import {
  ServerlessRequest,
  ServerlessResponse,
  checkRateLimit,
  getClientIp,
  getGeminiClient,
  getSafeErrorMessage,
  parseJsonBody,
  parseRateLimitInfo,
  sendJson,
} from './_shared.js';

const MAX_TRANSLATION_CACHE = 500;
const synopsisTranslationCache = new Map<string, string>();
const inFlightTranslations = new Map<string, Promise<string>>();

function getTranslationCacheKey(malId: unknown, title: string, synopsis: string): string {
  const idNum = Number(malId);
  if (Number.isInteger(idNum) && idNum > 0) {
    return `mal:${idNum}:${synopsis.length}`;
  }
  return `txt:${title.toLowerCase().slice(0, 80)}:${synopsis.length}:${synopsis.slice(0, 64)}`;
}

function setCachedTranslation(key: string, value: string): void {
  if (synopsisTranslationCache.size >= MAX_TRANSLATION_CACHE) {
    const oldestKey = synopsisTranslationCache.keys().next().value;
    if (oldestKey) synopsisTranslationCache.delete(oldestKey);
  }
  synopsisTranslationCache.set(key, value);
}

export default async function handler(req: ServerlessRequest, res: ServerlessResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const ipRetrySec = checkRateLimit('translate', getClientIp(req), 20, 60_000);
    if (ipRetrySec > 0) {
      res.setHeader('Retry-After', String(ipRetrySec));
      sendJson(res, 429, {
        error: `Terlalu banyak permintaan terjemahan. Silakan coba lagi dalam ${ipRetrySec} detik.`,
        code: 'RATE_LIMIT',
        retryAfterSec: ipRetrySec,
      });
      return;
    }

    const body = await parseJsonBody(req);
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 200) : '';
    const synopsis = typeof body.synopsis === 'string' ? body.synopsis.trim() : '';

    if (!synopsis) {
      sendJson(res, 400, { error: 'Sinopsis tidak boleh kosong.' });
      return;
    }

    if (synopsis.length > 6000) {
      sendJson(res, 400, { error: 'Sinopsis terlalu panjang untuk diterjemahkan.' });
      return;
    }

    const cacheKey = getTranslationCacheKey(body.malId, title, synopsis);
    const cached = synopsisTranslationCache.get(cacheKey);
    if (cached) {
      sendJson(res, 200, { translatedText: cached, cached: true });
      return;
    }

    let pending = inFlightTranslations.get(cacheKey);
    if (!pending) {
      pending = (async () => {
        const ai = getGeminiClient();
        const interaction = await ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          system_instruction:
            'Kamu adalah penerjemah profesional anime ke Bahasa Indonesia. Terjemahkan sinopsis anime berikut ke dalam Bahasa Indonesia yang alami, enak dibaca, dramatis seperlunya, dan akurat. Pertahankan nama karakter, nama tempat, dan istilah ikonik asli (misalnya Soul Society, Titan, Jujutsu). Jangan tambahkan komentar pembuka atau penutup, langsung berikan hasil terjemahan sinopsisnya saja.',
          input: `Judul Anime: ${title || 'Anime'}\n\nSinopsis Asli:\n${synopsis}`,
          generation_config: { thinking_level: 'minimal' },
          store: false,
        });

        const text = interaction.output_text?.trim();
        if (!text) {
          throw new Error('Gagal menghasilkan terjemahan sinopsis.');
        }
        setCachedTranslation(cacheKey, text);
        return text;
      })();

      inFlightTranslations.set(cacheKey, pending);
      pending.finally(() => {
        inFlightTranslations.delete(cacheKey);
      });
    }

    const translatedText = await pending;
    sendJson(res, 200, { translatedText });
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
      sendJson(res, 413, { error: 'Ukuran data terlalu besar.' });
      return;
    }
    if (err instanceof Error && err.message === 'INVALID_JSON') {
      sendJson(res, 400, { error: 'Format JSON tidak valid.' });
      return;
    }

    const { isRateLimit, retryAfterSec, message } = parseRateLimitInfo(err);
    if (isRateLimit) {
      res.setHeader('Retry-After', String(retryAfterSec));
      sendJson(res, 429, {
        error: `Batas terjemahan sementara tercapai. Silakan coba lagi dalam ${retryAfterSec} detik.`,
        code: 'RATE_LIMIT',
        retryAfterSec,
      });
      return;
    }

    console.error('Translation error:', message);
    sendJson(res, 500, { error: getSafeErrorMessage(message) });
  }
}

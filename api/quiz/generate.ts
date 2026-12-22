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
} from '../_shared.js';

interface GeneratedQuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: string;
}

const inFlightQuizGenerations = new Map<string, Promise<GeneratedQuizQuestion[]>>();
let quizCooldownUntil = 0;

export default async function handler(req: ServerlessRequest, res: ServerlessResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const ipRetrySec = checkRateLimit('quiz', getClientIp(req), 10, 60_000);
    if (ipRetrySec > 0) {
      res.setHeader('Retry-After', String(ipRetrySec));
      sendJson(res, 429, {
        error: `Terlalu banyak permintaan kuis. Silakan coba lagi dalam ${ipRetrySec} detik.`,
        code: 'RATE_LIMIT',
        retryAfterSec: ipRetrySec,
      });
      return;
    }

    const remainingCooldown = Math.ceil((quizCooldownUntil - Date.now()) / 1000);
    if (remainingCooldown > 0) {
      res.setHeader('Retry-After', String(remainingCooldown));
      sendJson(res, 429, {
        error: `Batas pembuatan kuis sementara tercapai. Silakan coba lagi dalam ${remainingCooldown} detik.`,
        code: 'RATE_LIMIT',
        retryAfterSec: remainingCooldown,
      });
      return;
    }

    const body = await parseJsonBody(req);
    const mode = body.mode === 'anime' ? 'anime' : 'global';
    const animeTitle = typeof body.animeTitle === 'string' ? body.animeTitle.trim().slice(0, 200) : '';
    const animeSynopsis = typeof body.animeSynopsis === 'string' ? body.animeSynopsis.trim().slice(0, 1500) : '';
    const rawGenres = Array.isArray(body.animeGenres) ? body.animeGenres : [];
    const animeGenres = rawGenres.filter((g: unknown): g is string => typeof g === 'string').slice(0, 8);
    const requestedCount = Number(body.count) || 5;
    const count = Math.min(10, Math.max(5, Math.round(requestedCount)));

    if (mode === 'anime' && !animeTitle) {
      sendJson(res, 400, { error: 'Pilih judul anime terlebih dahulu untuk kuis khusus.' });
      return;
    }

    const inflightKey = `${mode}:${animeTitle.toLowerCase()}:${count}`;
    let pending = inFlightQuizGenerations.get(inflightKey);

    if (!pending) {
      pending = (async () => {
        const ai = getGeminiClient();

        const prompt =
          mode === 'anime'
            ? `Buatlah tepat ${count} soal kuis pilihan ganda dalam Bahasa Indonesia khusus tentang anime "${animeTitle}".` +
              (animeGenres.length ? ` Genre: ${animeGenres.join(', ')}.` : '') +
              (animeSynopsis ? ` Konteks sinopsis: ${animeSynopsis}` : '') +
              ` Cakupan soal bisa meliputi karakter utama, kekuatan/kemampuan khas, alur cerita, studio animasi, latar dunia, atau fakta menarik yang akurat dan tidak ambigu. Setiap soal harus punya tepat 4 pilihan jawaban, 1 jawaban benar (correctIndex 0-3), tingkat kesulitan ("Mudah", "Sedang", atau "Sulit"), dan penjelasan singkat 1-2 kalimat dalam Bahasa Indonesia.`
            : `Buatlah tepat ${count} soal kuis pilihan ganda dalam Bahasa Indonesia tentang pengetahuan anime secara menyeluruh (beragam anime populer lintas genre dan era seperti Attack on Titan, Naruto, One Piece, Frieren, Demon Slayer, Jujutsu Kaisen, Fullmetal Alchemist, Death Note, Studio Ghibli, dll). Pastikan soal bervariasi (karakter, studio, lagu/tema, kekuatan, lore, istilah anime), akurat 100%, tidak ambigu, dan aman untuk semua umur (hindari konten 18+). Setiap soal harus punya tepat 4 pilihan jawaban, 1 jawaban benar (correctIndex 0-3), tingkat kesulitan ("Mudah", "Sedang", atau "Sulit"), dan penjelasan singkat 1-2 kalimat dalam Bahasa Indonesia.`;

        const interaction = await ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          system_instruction:
            'Kamu adalah pembuat soal trivia anime berbahasa Indonesia yang sangat teliti dan akurat. Selalu keluarkan JSON valid sesuai skema tanpa markdown atau teks tambahan.',
          input: prompt,
          generation_config: { thinking_level: 'minimal' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                questions: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      question: { type: 'string' },
                      options: {
                        type: 'array',
                        items: { type: 'string' },
                      },
                      correctIndex: { type: 'integer' },
                      explanation: { type: 'string' },
                      difficulty: { type: 'string' },
                    },
                    required: ['question', 'options', 'correctIndex', 'explanation', 'difficulty'],
                  },
                },
              },
              required: ['questions'],
            },
          },
        });

        const rawText = interaction.output_text?.trim() || '{}';
        const parsed = JSON.parse(rawText) as { questions?: GeneratedQuizQuestion[] };

        const validQuestions = (parsed.questions || [])
          .filter(
            (q) =>
              typeof q.question === 'string' &&
              Array.isArray(q.options) &&
              q.options.length === 4 &&
              typeof q.correctIndex === 'number' &&
              q.correctIndex >= 0 &&
              q.correctIndex < 4 &&
              typeof q.explanation === 'string'
          )
          .slice(0, count);

        if (validQuestions.length === 0) {
          throw new Error('Soal kuis gagal dibuat. Silakan coba lagi.');
        }
        return validQuestions;
      })();

      inFlightQuizGenerations.set(inflightKey, pending);
      pending.finally(() => {
        inFlightQuizGenerations.delete(inflightKey);
      });
    }

    const validQuestions = await pending;
    sendJson(res, 200, { questions: validQuestions });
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
      quizCooldownUntil = Date.now() + retryAfterSec * 1000;
      res.setHeader('Retry-After', String(retryAfterSec));
      sendJson(res, 429, {
        error: `Batas pembuatan kuis sementara tercapai. Silakan coba lagi dalam ${retryAfterSec} detik.`,
        code: 'RATE_LIMIT',
        retryAfterSec,
      });
      return;
    }

    console.error('Quiz generation error:', message);
    sendJson(res, 500, { error: getSafeErrorMessage(message) });
  }
}

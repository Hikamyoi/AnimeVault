import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi di server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Server-side cache & in-flight deduplication for synopsis translations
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

function parseRateLimitInfo(err: unknown): { isRateLimit: boolean; retryAfterSec: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err || 'Terjadi kesalahan server.');
  const status = (err as { status?: number; code?: number })?.status ?? (err as { code?: number })?.code;
  const isRateLimit =
    status === 429 ||
    /429|RESOURCE_EXHAUSTED|rate limit|quota exceeded/i.test(rawMessage);

  const retryMatch = rawMessage.match(/retry in\s+(\d+)\s*s/i);
  const retryAfterSec = retryMatch ? Math.max(5, Math.min(120, Number(retryMatch[1]))) : 60;

  return {
    isRateLimit,
    retryAfterSec,
    message: rawMessage,
  };
}

// Lightweight per-IP sliding-window rate limiter to protect server API quota
const MAX_RATE_LIMIT_ENTRIES = 1000;
const requestWindows = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(bucket: string, ip: string, maxRequests: number, windowMs: number): number {
  const now = Date.now();
  const key = `${bucket}:${ip || 'unknown'}`;
  const existing = requestWindows.get(key);

  if (!existing || existing.resetAt <= now) {
    if (requestWindows.size >= MAX_RATE_LIMIT_ENTRIES) {
      for (const [k, v] of requestWindows) {
        if (v.resetAt <= now) requestWindows.delete(k);
      }
      if (requestWindows.size >= MAX_RATE_LIMIT_ENTRIES) {
        const oldestKey = requestWindows.keys().next().value;
        if (oldestKey) requestWindows.delete(oldestKey);
      }
    }
    requestWindows.set(key, { count: 1, resetAt: now + windowMs });
    return 0;
  }

  if (existing.count >= maxRequests) {
    return Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  }

  existing.count += 1;
  return 0;
}

function getSafeErrorMessage(rawMessage: string): string {
  if (/GEMINI_API_KEY belum dikonfigurasi/i.test(rawMessage)) {
    return 'Kunci GEMINI_API_KEY belum dikonfigurasi di server.';
  }
  return 'Terjadi kesalahan saat memproses permintaan di server. Silakan coba lagi.';
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: '64kb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Translate English/foreign anime synopsis into natural Bahasa Indonesia
  app.post('/api/translate-synopsis', async (req, res) => {
    try {
      const ipRetrySec = checkRateLimit('translate', req.ip || 'unknown', 20, 60_000);
      if (ipRetrySec > 0) {
        res.setHeader('Retry-After', String(ipRetrySec));
        res.status(429).json({
          error: `Terlalu banyak permintaan terjemahan. Silakan coba lagi dalam ${ipRetrySec} detik.`,
          code: 'RATE_LIMIT',
          retryAfterSec: ipRetrySec,
        });
        return;
      }

      const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 200) : '';
      const synopsis = typeof req.body?.synopsis === 'string' ? req.body.synopsis.trim() : '';

      if (!synopsis) {
        res.status(400).json({ error: 'Sinopsis tidak boleh kosong.' });
        return;
      }

      if (synopsis.length > 6000) {
        res.status(400).json({ error: 'Sinopsis terlalu panjang untuk diterjemahkan.' });
        return;
      }

      const cacheKey = getTranslationCacheKey(req.body?.malId, title, synopsis);
      const cached = synopsisTranslationCache.get(cacheKey);
      if (cached) {
        res.json({ translatedText: cached, cached: true });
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
      res.json({ translatedText });
    } catch (err: unknown) {
      const { isRateLimit, retryAfterSec, message } = parseRateLimitInfo(err);
      if (isRateLimit) {
        res.setHeader('Retry-After', String(retryAfterSec));
        res.status(429).json({
          error: `Batas terjemahan sementara tercapai. Silakan coba lagi dalam ${retryAfterSec} detik.`,
          code: 'RATE_LIMIT',
          retryAfterSec,
        });
        return;
      }
      console.error('Translation error:', message);
      res.status(500).json({ error: getSafeErrorMessage(message) });
    }
  });

  // Server-side in-flight deduplication & brief rate-limit cooldown for quiz generation
  const inFlightQuizGenerations = new Map<string, Promise<Array<{ question: string; options: string[]; correctIndex: number; explanation: string; difficulty: string }>>>();
  let quizCooldownUntil = 0;

  // Generate dynamic anime trivia quiz questions (Global or specific anime)
  app.post('/api/quiz/generate', async (req, res) => {
    try {
      const ipRetrySec = checkRateLimit('quiz', req.ip || 'unknown', 10, 60_000);
      if (ipRetrySec > 0) {
        res.setHeader('Retry-After', String(ipRetrySec));
        res.status(429).json({
          error: `Terlalu banyak permintaan kuis. Silakan coba lagi dalam ${ipRetrySec} detik.`,
          code: 'RATE_LIMIT',
          retryAfterSec: ipRetrySec,
        });
        return;
      }

      const remainingCooldown = Math.ceil((quizCooldownUntil - Date.now()) / 1000);
      if (remainingCooldown > 0) {
        res.setHeader('Retry-After', String(remainingCooldown));
        res.status(429).json({
          error: `Batas pembuatan kuis sementara tercapai. Silakan coba lagi dalam ${remainingCooldown} detik.`,
          code: 'RATE_LIMIT',
          retryAfterSec: remainingCooldown,
        });
        return;
      }

      const mode = req.body?.mode === 'anime' ? 'anime' : 'global';
      const animeTitle = typeof req.body?.animeTitle === 'string' ? req.body.animeTitle.trim().slice(0, 200) : '';
      const animeSynopsis = typeof req.body?.animeSynopsis === 'string' ? req.body.animeSynopsis.trim().slice(0, 1500) : '';
      const rawGenres = Array.isArray(req.body?.animeGenres) ? req.body.animeGenres : [];
      const animeGenres = rawGenres.filter((g: unknown): g is string => typeof g === 'string').slice(0, 8);
      const requestedCount = Number(req.body?.count) || 5;
      const count = Math.min(10, Math.max(5, Math.round(requestedCount)));

      if (mode === 'anime' && !animeTitle) {
        res.status(400).json({ error: 'Pilih judul anime terlebih dahulu untuk kuis khusus.' });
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
          const parsed = JSON.parse(rawText) as {
            questions?: Array<{
              question: string;
              options: string[];
              correctIndex: number;
              explanation: string;
              difficulty: string;
            }>;
          };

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
      res.json({ questions: validQuestions });
    } catch (err: unknown) {
      const { isRateLimit, retryAfterSec, message } = parseRateLimitInfo(err);
      if (isRateLimit) {
        quizCooldownUntil = Date.now() + retryAfterSec * 1000;
        res.setHeader('Retry-After', String(retryAfterSec));
        res.status(429).json({
          error: `Batas pembuatan kuis sementara tercapai. Silakan coba lagi dalam ${retryAfterSec} detik.`,
          code: 'RATE_LIMIT',
          retryAfterSec,
        });
        return;
      }
      console.error('Quiz generation error:', message);
      res.status(500).json({ error: getSafeErrorMessage(message) });
    }
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

createApp();

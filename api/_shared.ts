import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI } from '@google/genai';

export interface ServerlessRequest extends IncomingMessage {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
}

export interface ServerlessResponse extends ServerResponse {
  status?: (code: number) => ServerlessResponse;
  json?: (data: unknown) => void;
}

const MAX_BODY_BYTES = 64 * 1024; // 64 KB
const MAX_RATE_LIMIT_ENTRIES = 1000;
const requestWindows = new Map<string, { count: number; resetAt: number }>();

export function setSecurityHeaders(res: ServerlessResponse): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
}

export function sendJson(res: ServerlessResponse, statusCode: number, payload: unknown): void {
  setSecurityHeaders(res);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export function getClientIp(req: ServerlessRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return String(forwarded[0]).split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function checkRateLimit(
  bucket: string,
  ip: string,
  maxRequests: number,
  windowMs: number
): number {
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

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi di server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function parseRateLimitInfo(err: unknown): {
  isRateLimit: boolean;
  retryAfterSec: number;
  message: string;
} {
  const rawMessage = err instanceof Error ? err.message : String(err || 'Terjadi kesalahan server.');
  const status =
    (err as { status?: number; code?: number })?.status ??
    (err as { code?: number })?.code;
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

export function getSafeErrorMessage(rawMessage: string): string {
  if (/GEMINI_API_KEY belum dikonfigurasi/i.test(rawMessage)) {
    return 'Kunci GEMINI_API_KEY belum dikonfigurasi di server.';
  }
  return 'Terjadi kesalahan saat memproses permintaan di server. Silakan coba lagi.';
}

export async function parseJsonBody(req: ServerlessRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    if (req.body.length > MAX_BODY_BYTES) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    return req.body ? (JSON.parse(req.body) as Record<string, unknown>) : {};
  }

  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks: Buffer[] = [];

    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8').trim();
        resolve(text ? (JSON.parse(text) as Record<string, unknown>) : {});
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });

    req.on('error', reject);
  });
}

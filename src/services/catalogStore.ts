import { JikanAnime } from '../types';

const CURATED_ANIME_KEY = 'anime_vault_curated_anime_v1';
const BLOCKED_ANIME_KEY = 'anime_vault_blocked_anime_v1';

export interface BlockedAnimeEntry {
  mal_id: number;
  title: string;
  addedAt: number;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

// --- Curated / Featured Upcoming Anime (managed by Admin) ---
export function getCuratedAnime(): JikanAnime[] {
  const list = readJson<JikanAnime[]>(CURATED_ANIME_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function addCuratedAnime(anime: JikanAnime): JikanAnime[] {
  const existing = getCuratedAnime().filter((a) => a.mal_id !== anime.mal_id);
  const next = [anime, ...existing];
  writeJson(CURATED_ANIME_KEY, next);
  return next;
}

export function removeCuratedAnime(malId: number): JikanAnime[] {
  const next = getCuratedAnime().filter((a) => a.mal_id !== malId);
  writeJson(CURATED_ANIME_KEY, next);
  return next;
}

// --- Blocked / Hidden Anime List (managed by Admin) ---
export function getBlockedAnimeList(): BlockedAnimeEntry[] {
  const list = readJson<BlockedAnimeEntry[]>(BLOCKED_ANIME_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function getBlockedAnimeIds(): Set<number> {
  return new Set(getBlockedAnimeList().map((item) => item.mal_id));
}

export function isAnimeBlocked(malId: number): boolean {
  return getBlockedAnimeIds().has(malId);
}

export function blockAnime(malId: number, title: string): BlockedAnimeEntry[] {
  const existing = getBlockedAnimeList().filter((b) => b.mal_id !== malId);
  const next = [{ mal_id: malId, title: title.trim() || `Anime #${malId}`, addedAt: Date.now() }, ...existing];
  writeJson(BLOCKED_ANIME_KEY, next);
  // Also remove from curated if it was featured
  removeCuratedAnime(malId);
  return next;
}

export function unblockAnime(malId: number): BlockedAnimeEntry[] {
  const next = getBlockedAnimeList().filter((b) => b.mal_id !== malId);
  writeJson(BLOCKED_ANIME_KEY, next);
  return next;
}

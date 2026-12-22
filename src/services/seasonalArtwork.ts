import { SeasonTheme } from '../types';

export interface SeasonalShowcaseItem {
  id: number;
  title: string;
  seasonYear: number;
  bannerImage: string | null;
  coverImage: string;
  siteUrl: string;
  moodLabel: string;
}

const TARGET_SEASON_YEAR = 2026;
const CACHE_PREFIX = 'anime_vault_seasonal_artwork_v3_2026_';
const CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

const SEASON_DISPLAY_LABELS: Record<SeasonTheme, string> = {
  spring: 'Spring 2026',
  summer: 'Summer 2026',
  fall: 'Fall 2026',
  winter: 'Winter 2026',
};

// Strictly block 18+, GL/BL, and swimsuit/fanservice tags so posters stay tasteful
const BLOCKED_TAGS = new Set([
  'ecchi',
  'erotica',
  'hentai',
  'girls love',
  "girls' love",
  'boys love',
  "boys' love",
  'yuri',
  'yaoi',
  'shoujo ai',
  'shounen ai',
  'nudity',
  'swimsuit',
  'bikini',
  'fanservice',
  'fan service',
  'sexual content',
]);

const memoryCache = new Map<SeasonTheme, SeasonalShowcaseItem[]>();
const inFlight = new Map<SeasonTheme, Promise<SeasonalShowcaseItem[]>>();

function readCache(season: SeasonTheme): SeasonalShowcaseItem[] | null {
  const mem = memoryCache.get(season);
  if (mem && mem.length > 0) return mem;
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + season);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts: number; items: SeasonalShowcaseItem[] };
    if (
      parsed &&
      Array.isArray(parsed.items) &&
      parsed.items.length > 0 &&
      Date.now() - parsed.ts < CACHE_TTL_MS
    ) {
      memoryCache.set(season, parsed.items);
      return parsed.items;
    }
  } catch {
    // Ignore storage issues
  }
  return null;
}

function writeCache(season: SeasonTheme, items: SeasonalShowcaseItem[]): void {
  memoryCache.set(season, items);
  try {
    localStorage.setItem(CACHE_PREFIX + season, JSON.stringify({ ts: Date.now(), items }));
  } catch {
    // Ignore storage issues
  }
}

export function getCachedSeasonalShowcase(season: SeasonTheme): SeasonalShowcaseItem[] {
  return readCache(season) || [];
}

export async function fetchSeasonalShowcase(season: SeasonTheme): Promise<SeasonalShowcaseItem[]> {
  const cached = readCache(season);
  if (cached) return cached;

  const pending = inFlight.get(season);
  if (pending) return pending;

  const moodLabel = `Tayang ${SEASON_DISPLAY_LABELS[season]}`;

  const job = (async (): Promise<SeasonalShowcaseItem[]> => {
    const gql = `
      query ($season: MediaSeason, $seasonYear: Int) {
        Page(page: 1, perPage: 30) {
          media(
            season: $season
            seasonYear: $seasonYear
            type: ANIME
            isAdult: false
            genre_not_in: ["Ecchi", "Hentai"]
            format_in: [TV, MOVIE, ONA]
            sort: [POPULARITY_DESC]
          ) {
            id
            idMal
            isAdult
            title {
              english
              romaji
            }
            seasonYear
            bannerImage
            coverImage {
              extraLarge
              large
            }
            genres
            tags {
              name
            }
            siteUrl
          }
        }
      }
    `;

    try {
      const res = await fetch('https://graphql.anilist.co', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          query: gql,
          variables: { season: season.toUpperCase(), seasonYear: TARGET_SEASON_YEAR },
        }),
        signal: AbortSignal.timeout(5500),
      });

      if (res.ok) {
        const json = await res.json();
        const mediaList: any[] = json?.data?.Page?.media || [];

        const safeItems: SeasonalShowcaseItem[] = mediaList
          .filter((m) => {
            if (!m || m.isAdult) return false;
            const cover = m.coverImage?.extraLarge || m.coverImage?.large;
            if (!cover) return false;

            const labels = [
              ...(Array.isArray(m.genres) ? m.genres : []),
              ...(Array.isArray(m.tags) ? m.tags.map((t: any) => String(t?.name || '')) : []),
            ];
            return !labels.some((label) => BLOCKED_TAGS.has(String(label).toLowerCase()));
          })
          .map((m) => ({
            id: Number(m.idMal || m.id),
            title: String(m.title?.english || m.title?.romaji || 'Anime'),
            seasonYear: Number(m.seasonYear || TARGET_SEASON_YEAR),
            bannerImage: m.bannerImage ? String(m.bannerImage) : null,
            coverImage: String(m.coverImage?.extraLarge || m.coverImage?.large),
            siteUrl: String(m.siteUrl || ''),
            moodLabel,
          }))
          .slice(0, 12);

        if (safeItems.length > 0) {
          writeCache(season, safeItems);
          return safeItems;
        }
      }
    } catch {
      // Fall back to Jikan 2026 seasonal lineup
    }

    try {
      const res = await fetch(
        `https://api.jikan.moe/v4/seasons/${TARGET_SEASON_YEAR}/${season}?sfw=true&limit=20`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (res.ok) {
        const json = await res.json();
        const raw: any[] = json?.data || [];
        const safeItems: SeasonalShowcaseItem[] = raw
          .filter((a) => {
            const cover = a.images?.jpg?.large_image_url || a.images?.jpg?.image_url;
            if (!cover) return false;
            const labels = [
              ...(a.genres || []).map((g: any) => String(g?.name || '')),
              ...(a.explicit_genres || []).map((g: any) => String(g?.name || '')),
            ];
            return !labels.some((label) => BLOCKED_TAGS.has(label.toLowerCase()));
          })
          .map((a) => ({
            id: Number(a.mal_id),
            title: String(a.title_english || a.title || 'Anime'),
            seasonYear: TARGET_SEASON_YEAR,
            bannerImage: null,
            coverImage: String(a.images?.jpg?.large_image_url || a.images?.jpg?.image_url),
            siteUrl: String(a.url || ''),
            moodLabel,
          }))
          .slice(0, 12);

        if (safeItems.length > 0) {
          writeCache(season, safeItems);
          return safeItems;
        }
      }
    } catch {
      // Exhausted
    }

    return [];
  })();

  inFlight.set(season, job);
  job.finally(() => inFlight.delete(season));
  return job;
}

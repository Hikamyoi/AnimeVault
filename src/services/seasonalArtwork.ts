import { SeasonTheme } from '../types';

export interface SeasonalShowcaseItem {
  id: number;
  title: string;
  seasonYear: number | null;
  bannerImage: string | null;
  coverImage: string;
  siteUrl: string;
}

const CACHE_PREFIX = 'anime_vault_seasonal_artwork_v1_';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

// Strictly block 18+, GL/BL, and swimsuit/fanservice tags so seasonal artwork stays tasteful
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
  'beach',
  'harem',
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

  const job = (async (): Promise<SeasonalShowcaseItem[]> => {
    const gql = `
      query ($season: MediaSeason) {
        Page(page: 1, perPage: 25) {
          media(
            season: $season
            type: ANIME
            isAdult: false
            genre_not_in: ["Ecchi", "Hentai"]
            sort: [POPULARITY_DESC]
            format: TV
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
          variables: { season: season.toUpperCase() },
        }),
        signal: AbortSignal.timeout(5500),
      });

      if (!res.ok) return [];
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
          seasonYear: m.seasonYear ? Number(m.seasonYear) : null,
          bannerImage: m.bannerImage ? String(m.bannerImage) : null,
          coverImage: String(m.coverImage?.extraLarge || m.coverImage?.large),
          siteUrl: String(m.siteUrl || ''),
        }));

      // Prefer anime that have high-res widescreen bannerImage first
      const withBanners = safeItems.filter((item) => Boolean(item.bannerImage));
      const finalList = (withBanners.length >= 3 ? withBanners : safeItems).slice(0, 10);

      if (finalList.length > 0) {
        writeCache(season, finalList);
      }
      return finalList;
    } catch {
      return [];
    }
  })();

  inFlight.set(season, job);
  job.finally(() => inFlight.delete(season));
  return job;
}

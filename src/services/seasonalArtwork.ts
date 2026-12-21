import { SeasonTheme } from '../types';

export interface SeasonalShowcaseItem {
  id: number;
  title: string;
  seasonYear: number | null;
  bannerImage: string | null;
  coverImage: string;
  siteUrl: string;
  moodLabel: string;
}

const CACHE_PREFIX = 'anime_vault_seasonal_artwork_v2_';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

// Curated real anime whose actual visuals, settings, and character outfits match each season
// (100% verified MyAnimeList IDs, tasteful & safe for all ages — no 18+, GL/BL, or swimsuit fanservice)
const CURATED_SEASON_MAL_IDS: Record<SeasonTheme, { mood: string; ids: number[] }> = {
  spring: {
    mood: 'Sakura & Musim Semi',
    ids: [23273, 1689, 2167, 33352, 12189],
    // Shigatsu wa Kimi no Uso, 5 Centimeters Per Second, Clannad, Violet Evergarden, Hyouka
  },
  summer: {
    mood: 'Festival, Yukata & Kembang Api',
    ids: [10408, 34498, 4081, 9989, 22789, 5681],
    // Hotarubi no Mori e, Fireworks, Natsume Yuujinchou, Anohana, Barakamon, Summer Wars
  },
  fall: {
    mood: 'Daun Gugur & Senja Hangat',
    ids: [2966, 31646, 32281, 16782, 54492],
    // Spice and Wolf, Sangatsu no Lion, Kimi no Na wa, Garden of Words, Kusuriya no Hitorigoto
  },
  winter: {
    mood: 'Salju, Syal & Mantel Musim Dingin',
    ids: [34798, 31043, 35839, 52991],
    // Yuru Camp, ERASED, A Place Further Than the Universe, Sousou no Frieren
  },
};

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

  const { mood, ids } = CURATED_SEASON_MAL_IDS[season];

  const job = (async (): Promise<SeasonalShowcaseItem[]> => {
    const gql = `
      query ($ids: [Int]) {
        Page(page: 1, perPage: 12) {
          media(idMal_in: $ids, type: ANIME, isAdult: false) {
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
          variables: { ids },
        }),
        signal: AbortSignal.timeout(5500),
      });

      if (!res.ok) return [];
      const json = await res.json();
      const mediaList: any[] = json?.data?.Page?.media || [];

      const byMalId = new Map<number, SeasonalShowcaseItem>();
      for (const m of mediaList) {
        if (!m || m.isAdult) continue;
        const cover = m.coverImage?.extraLarge || m.coverImage?.large;
        if (!cover) continue;

        const labels = [
          ...(Array.isArray(m.genres) ? m.genres : []),
          ...(Array.isArray(m.tags) ? m.tags.map((t: any) => String(t?.name || '')) : []),
        ];
        if (labels.some((label) => BLOCKED_TAGS.has(String(label).toLowerCase()))) {
          continue;
        }

        const malId = Number(m.idMal || m.id);
        byMalId.set(malId, {
          id: malId,
          title: String(m.title?.english || m.title?.romaji || 'Anime'),
          seasonYear: m.seasonYear ? Number(m.seasonYear) : null,
          bannerImage: m.bannerImage ? String(m.bannerImage) : null,
          coverImage: String(cover),
          siteUrl: String(m.siteUrl || ''),
          moodLabel: mood,
        });
      }

      // Preserve curated priority order (most iconic outfits/visuals for each season first)
      const ordered = ids
        .map((id) => byMalId.get(id))
        .filter((item): item is SeasonalShowcaseItem => Boolean(item));

      const withBanners = ordered.filter((item) => Boolean(item.bannerImage));
      const finalList = withBanners.length > 0 ? [...withBanners, ...ordered.filter((i) => !i.bannerImage)] : ordered;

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

import { JikanAnime, AnimeCharacter, AnimeStaff } from '../types';
import { getBlockedAnimeIds } from './catalogStore';

const JIKAN_BASE_URL = 'https://api.jikan.moe/v4';
const ANILIST_GRAPHQL_URL = 'https://graphql.anilist.co';
const KITSU_BASE_URL = 'https://kitsu.io/api/edge';

// Safe genres only — strictly excludes 18+ / NSFW (Ecchi, Erotica, Hentai)
export interface SafeGenreOption {
  id: string; // AniList genre string
  jikanId: number; // MyAnimeList/Jikan genre ID
  label: string; // Indonesian/display label
}

export const SAFE_ANIME_GENRES: SafeGenreOption[] = [
  { id: 'Action', jikanId: 1, label: 'Action' },
  { id: 'Adventure', jikanId: 2, label: 'Adventure' },
  { id: 'Comedy', jikanId: 4, label: 'Comedy' },
  { id: 'Drama', jikanId: 8, label: 'Drama' },
  { id: 'Fantasy', jikanId: 10, label: 'Fantasy' },
  { id: 'Horror', jikanId: 14, label: 'Horror' },
  { id: 'Mecha', jikanId: 18, label: 'Mecha' },
  { id: 'Music', jikanId: 19, label: 'Music' },
  { id: 'Mystery', jikanId: 7, label: 'Mystery' },
  { id: 'Psychological', jikanId: 40, label: 'Psychological' },
  { id: 'Romance', jikanId: 22, label: 'Romance' },
  { id: 'Sci-Fi', jikanId: 24, label: 'Sci-Fi' },
  { id: 'Slice of Life', jikanId: 36, label: 'Slice of Life' },
  { id: 'Sports', jikanId: 30, label: 'Sports' },
  { id: 'Supernatural', jikanId: 37, label: 'Supernatural' },
  { id: 'Thriller', jikanId: 41, label: 'Thriller / Suspense' },
];

// Strictly excludes 18+/NSFW (Ecchi, Erotica, Hentai) as well as Girls Love (Yuri) & Boys Love (Yaoi)
const BLOCKED_GENRES_AND_TAGS = new Set([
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
]);

// Jikan MAL genre IDs: 9 = Ecchi, 12 = Hentai, 26 = Girls Love, 28 = Boys Love, 49 = Erotica
const JIKAN_EXCLUDED_GENRE_IDS = '9,49,12,26,28';

function isSafeAnime(
  anime: JikanAnime & {
    isAdult?: boolean;
    explicit_genres?: Array<{ name: string }>;
    tags?: Array<{ name: string }>;
  }
): boolean {
  if ((anime as any).isAdult === true) return false;
  if (anime.rating && /^rx/i.test(anime.rating)) return false;

  const blockedIds = getBlockedAnimeIds();
  if (anime.mal_id && blockedIds.has(anime.mal_id)) return false;

  const allLabels = [
    ...(anime.genres || []).map((g) => g.name.toLowerCase()),
    ...((anime as any).explicit_genres || []).map((g: { name: string }) => g.name.toLowerCase()),
    ...((anime as any).tags || []).map((t: { name: string }) => t.name.toLowerCase()),
  ];

  return !allLabels.some((g) => BLOCKED_GENRES_AND_TAGS.has(g));
}

function isSafeAniListMedia(media: any): boolean {
  if (!media || media.isAdult) return false;
  const malId = Number(media.idMal || media.id || 0);
  if (malId && getBlockedAnimeIds().has(malId)) return false;

  const genres: string[] = Array.isArray(media.genres) ? media.genres : [];
  const tags: string[] = Array.isArray(media.tags)
    ? media.tags.map((t: any) => String(t?.name || ''))
    : [];

  return ![...genres, ...tags].some((label) =>
    BLOCKED_GENRES_AND_TAGS.has(label.toLowerCase())
  );
}

function filterSafeAnimeList(list: JikanAnime[]): JikanAnime[] {
  return list.filter(isSafeAnime);
}

// In-memory cache to speed up repeated queries and avoid hitting rate limits
const cache = new Map<string, { data: JikanAnime[]; hasNextPage: boolean; totalItems: number; timestamp: number }>();
const charStaffCache = new Map<number, { characters: AnimeCharacter[]; staff: AnimeStaff[]; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes
const SYNOPSIS_ID_CACHE_KEY = 'anime_vault_synopsis_id_v1';

/**
 * Maps an AniList media item into standard JikanAnime format
 */
function convertAniListMediaToJikan(media: any): JikanAnime {
  const mal_id = Number(media.idMal || media.id || Date.now());
  const english = media.title?.english?.trim() || null;
  const romaji = media.title?.romaji?.trim() || null;
  const native = media.title?.native?.trim() || null;
  const mainTitle = english || romaji || native || 'Untitled Anime';
  const cleanTrailerId = media.trailer?.id ? String(media.trailer.id).trim() : null;

  return {
    mal_id,
    url: media.idMal ? `https://myanimelist.net/anime/${media.idMal}` : `https://anilist.co/anime/${media.id}`,
    images: {
      jpg: {
        image_url: media.coverImage?.large || media.coverImage?.medium || '',
        small_image_url: media.coverImage?.medium || media.coverImage?.large || '',
        large_image_url: media.coverImage?.extraLarge || media.coverImage?.large || '',
      },
      webp: {
        image_url: media.coverImage?.large || '',
        small_image_url: media.coverImage?.medium || '',
        large_image_url: media.coverImage?.extraLarge || '',
      },
    },
    trailer:
      media.trailer?.site === 'youtube' && cleanTrailerId
        ? {
            youtube_id: cleanTrailerId,
            url: `https://www.youtube.com/watch?v=${cleanTrailerId}`,
            embed_url: `https://www.youtube.com/embed/${cleanTrailerId}`,
          }
        : undefined,
    title: mainTitle,
    title_english: english,
    title_japanese: native,
    type: media.format ? (media.format === 'TV' ? 'TV' : media.format === 'MOVIE' ? 'Movie' : media.format) : 'TV',
    source: media.source || 'Unknown',
    episodes: media.episodes || null,
    status:
      media.status === 'FINISHED'
        ? 'Finished Airing'
        : media.status === 'RELEASING'
        ? 'Currently Airing'
        : media.status === 'NOT_YET_RELEASED'
        ? 'Not yet aired'
        : media.status || null,
    airing: media.status === 'RELEASING',
    score: media.averageScore ? +(media.averageScore / 10).toFixed(2) : null,
    scored_by: media.popularity || null,
    rank: null,
    popularity: media.popularity || null,
    synopsis: media.description
      ? media.description.replace(/<[^>]*>?/gm, '').trim()
      : 'Tidak ada sinopsis yang tersedia untuk anime ini.',
    season: media.season ? media.season.toLowerCase() : null,
    year: media.seasonYear || media.startDate?.year || null,
    studios:
      media.studios?.nodes?.map((s: any, idx: number) => ({
        mal_id: idx + 1,
        name: s.name,
      })) || [],
    genres:
      media.genres?.map((g: string, idx: number) => ({
        mal_id: idx + 1,
        type: 'anime',
        name: g,
      })) || [],
  };
}

/**
 * Maps a Kitsu anime item into standard JikanAnime format
 */
function convertKitsuToJikan(item: any): JikanAnime {
  const attr = item.attributes || {};
  const id = Number(item.id) || Date.now();
  const english = attr.titles?.en?.trim() || attr.titles?.en_jp?.trim() || null;
  const romaji = attr.canonicalTitle?.trim() || attr.titles?.en_jp?.trim() || null;
  const native = attr.titles?.ja_jp?.trim() || null;
  const title = english || romaji || attr.canonicalTitle || 'Untitled Anime';

  return {
    mal_id: id,
    url: `https://kitsu.app/anime/${item.id}`,
    images: {
      jpg: {
        image_url: attr.posterImage?.large || attr.posterImage?.medium || attr.posterImage?.original || '',
        small_image_url: attr.posterImage?.small || attr.posterImage?.medium || '',
        large_image_url: attr.posterImage?.large || attr.posterImage?.original || '',
      },
      webp: {
        image_url: attr.posterImage?.large || '',
        small_image_url: attr.posterImage?.small || '',
        large_image_url: attr.posterImage?.large || '',
      },
    },
    trailer: attr.youtubeVideoId
      ? {
          youtube_id: attr.youtubeVideoId,
          url: `https://www.youtube.com/watch?v=${attr.youtubeVideoId}`,
          embed_url: `https://www.youtube.com/embed/${attr.youtubeVideoId}`,
        }
      : undefined,
    title,
    title_english: english,
    title_japanese: native,
    type: attr.subtype ? attr.subtype.toUpperCase() : 'TV',
    source: 'Anime',
    episodes: attr.episodeCount || null,
    status:
      attr.status === 'finished'
        ? 'Finished Airing'
        : attr.status === 'current'
        ? 'Currently Airing'
        : attr.status === 'upcoming'
        ? 'Not yet aired'
        : attr.status || null,
    airing: attr.status === 'current',
    score: attr.averageRating ? +(Number(attr.averageRating) / 10).toFixed(2) : null,
    scored_by: attr.userCount || null,
    rank: attr.ratingRank || null,
    popularity: attr.popularityRank || null,
    synopsis: attr.synopsis || attr.description || 'Tidak ada sinopsis yang tersedia untuk anime ini.',
    season: null,
    year: attr.startDate ? new Date(attr.startDate).getFullYear() : null,
    studios: [],
    genres: [],
  };
}

/**
 * Direct search on Jikan API (SFW + optional safe genre)
 */
async function fetchJikanSearch(
  cleanQuery: string,
  page: number,
  limit: number,
  genreId?: string,
  timeoutMs = 3500
): Promise<{ data: JikanAnime[]; hasNextPage: boolean; totalItems: number }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const genreMatch = genreId ? SAFE_ANIME_GENRES.find((g) => g.id === genreId) : undefined;
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      sfw: 'true',
      genres_exclude: JIKAN_EXCLUDED_GENRE_IDS, // Exclude Ecchi, Erotica, Hentai, Girls Love, Boys Love
    });
    if (cleanQuery) params.set('q', cleanQuery);
    if (genreMatch) params.set('genres', String(genreMatch.jikanId));
    if (!cleanQuery) params.set('order_by', 'popularity');

    const url = `${JIKAN_BASE_URL}/anime?${params.toString()}`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`Jikan status ${res.status}`);
    }

    const json = await res.json();
    const raw: JikanAnime[] = json.data || [];
    const data = filterSafeAnimeList(raw);
    if (!data.length) throw new Error('No safe items in Jikan');

    const hasNextPage = json.pagination?.has_next_page ?? false;
    const totalItems = json.pagination?.items?.total ?? data.length;
    return { data, hasNextPage, totalItems };
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

/**
 * Direct search or explore on AniList GraphQL (SFW + optional safe genre)
 */
async function fetchAniListMedia(
  options: {
    search?: string;
    genre?: string;
    filter?: 'airing' | 'bypopularity' | 'favorite' | 'upcoming';
    page?: number;
    limit?: number;
  },
  timeoutMs = 5000
): Promise<{ data: JikanAnime[]; hasNextPage: boolean; totalItems: number }> {
  const page = options.page || 1;
  const perPage = options.limit || 24;

  let sortClause = '[POPULARITY_DESC]';
  let statusFilter: string | undefined;

  if (options.search) {
    sortClause = '[SEARCH_MATCH, POPULARITY_DESC]';
  } else if (options.filter === 'favorite') {
    sortClause = '[SCORE_DESC, POPULARITY_DESC]';
  } else if (options.filter === 'airing') {
    sortClause = '[POPULARITY_DESC]';
    statusFilter = 'RELEASING';
  } else if (options.filter === 'upcoming') {
    sortClause = '[POPULARITY_DESC]';
    statusFilter = 'NOT_YET_RELEASED';
  }

  const gql = `
    query ($search: String, $genre: String, $status: MediaStatus, $page: Int, $perPage: Int) {
      Page(page: $page, perPage: $perPage) {
        pageInfo {
          hasNextPage
          total
        }
        media(
          search: $search
          genre: $genre
          status: $status
          type: ANIME
          isAdult: false
          genre_not_in: ["Ecchi", "Hentai"]
          sort: ${sortClause}
        ) {
          id
          idMal
          isAdult
          title {
            romaji
            english
            native
          }
          coverImage {
            large
            extraLarge
            medium
          }
          format
          episodes
          status
          averageScore
          popularity
          genres
          tags {
            name
          }
          description
          season
          seasonYear
          startDate {
            year
          }
          studios(isMain: true) {
            nodes {
              name
            }
          }
          trailer {
            id
            site
          }
        }
      }
    }
  `;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const variables: Record<string, unknown> = {
      page,
      perPage,
    };
    if (options.search) variables.search = options.search;
    if (options.genre) variables.genre = options.genre;
    if (statusFilter) variables.status = statusFilter;

    const res = await fetch(ANILIST_GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        query: gql,
        variables,
      }),
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`AniList status ${res.status}`);
    }

    const json = await res.json();
    const mediaList = json.data?.Page?.media || [];
    if (!mediaList.length) throw new Error('No items in AniList');

    const safeMedia = mediaList.filter(isSafeAniListMedia);

    const data = safeMedia.map(convertAniListMediaToJikan);
    if (!data.length) throw new Error('No safe items in AniList');

    const hasNextPage = json.data?.Page?.pageInfo?.hasNextPage ?? false;
    const totalItems = json.data?.Page?.pageInfo?.total ?? data.length;
    return { data, hasNextPage, totalItems };
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

/**
 * Direct search on Kitsu REST API
 */
async function fetchKitsuSearch(
  cleanQuery: string,
  limit: number,
  genreId?: string,
  timeoutMs = 4500
): Promise<{ data: JikanAnime[]; hasNextPage: boolean; totalItems: number }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const params = new URLSearchParams({
      'page[limit]': String(limit),
    });
    if (cleanQuery) params.set('filter[text]', cleanQuery);
    if (genreId) params.set('filter[categories]', genreId.toLowerCase());

    const url = `${KITSU_BASE_URL}/anime?${params.toString()}`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`Kitsu status ${res.status}`);
    }

    const json = await res.json();
    const blockedIds = getBlockedAnimeIds();
    const items = (json.data || []).filter((item: any) => {
      const ageRating = String(item.attributes?.ageRating || '').toUpperCase();
      const id = Number(item.id || 0);
      return ageRating !== 'R18' && !(id && blockedIds.has(id));
    });
    if (!items.length) throw new Error('No items in Kitsu');

    const data = items.map(convertKitsuToJikan);
    return { data, hasNextPage: false, totalItems: data.length };
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

/**
 * Search anime with multi-source resilient racing (Jikan + AniList + Kitsu),
 * supporting optional safe genre filter and strictly excluding 18+ genres.
 */
export async function searchAnime(
  query: string,
  page = 1,
  limit = 24,
  genre?: string
): Promise<{ data: JikanAnime[]; hasNextPage: boolean; totalItems: number }> {
  const cleanQuery = query.trim();
  const cleanGenre = genre?.trim() || '';
  const cacheKey = `search:${cleanQuery.toLowerCase()}:g=${cleanGenre.toLowerCase()}:${page}:${limit}`;

  if (cache.has(cacheKey)) {
    const cached = cache.get(cacheKey)!;
    if (Date.now() - cached.timestamp < CACHE_TTL) {
      const safe = filterSafeAnimeList(cached.data);
      return {
        data: safe,
        hasNextPage: cached.hasNextPage,
        totalItems: safe.length,
      };
    }
  }

  // If query is empty and no genre, delegate to getTopAnime
  if (!cleanQuery && !cleanGenre) {
    const topData = await getTopAnime('bypopularity', limit);
    return {
      data: topData,
      hasNextPage: false,
      totalItems: topData.length,
    };
  }

  // Race AniList and Jikan concurrently (AniList starts after brief 350ms head start for Jikan)
  const jikanJob = fetchJikanSearch(cleanQuery, page, limit, cleanGenre || undefined);
  const anilistJob = (async () => {
    await new Promise((r) => setTimeout(r, 350));
    return fetchAniListMedia({
      search: cleanQuery || undefined,
      genre: cleanGenre || undefined,
      filter: cleanQuery ? undefined : 'bypopularity',
      page,
      limit,
    });
  })();

  try {
    const result = await Promise.any([jikanJob, anilistJob]);
    if (result.data.length > 0) {
      cache.set(cacheKey, {
        data: result.data,
        hasNextPage: result.hasNextPage,
        totalItems: result.totalItems,
        timestamp: Date.now(),
      });
      return result;
    }
  } catch {
    // Both Jikan and AniList failed or returned empty; fall back to Kitsu
  }

  try {
    const kitsuResult = await fetchKitsuSearch(cleanQuery, limit, cleanGenre || undefined);
    if (kitsuResult.data.length > 0) {
      cache.set(cacheKey, {
        data: kitsuResult.data,
        hasNextPage: kitsuResult.hasNextPage,
        totalItems: kitsuResult.totalItems,
        timestamp: Date.now(),
      });
      return kitsuResult;
    }
  } catch (e) {
    console.error('All search providers failed for query:', cleanQuery, e);
  }

  return {
    data: [],
    hasNextPage: false,
    totalItems: 0,
  };
}

/**
 * Fetch curated explore categories (Popular, Airing, Upcoming, Top Rated) with optional safe genre filter.
 * Races Jikan + AniList GraphQL + Kitsu fallback so tabs never return empty on Jikan timeouts.
 */
export async function getTopAnime(
  filter: 'airing' | 'bypopularity' | 'favorite' | 'upcoming' = 'bypopularity',
  limit = 24,
  genre?: string
): Promise<JikanAnime[]> {
  const cleanGenre = genre?.trim() || '';
  const cacheKey = `top:${filter}:g=${cleanGenre.toLowerCase()}:${limit}`;

  if (cache.has(cacheKey)) {
    const cached = cache.get(cacheKey)!;
    if (Date.now() - cached.timestamp < CACHE_TTL) {
      return filterSafeAnimeList(cached.data);
    }
  }

  const jikanJob = (async (): Promise<JikanAnime[]> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3200);
    try {
      let url = '';
      if (cleanGenre) {
        const genreMatch = SAFE_ANIME_GENRES.find((g) => g.id === cleanGenre);
        const params = new URLSearchParams({
          limit: String(limit),
          sfw: 'true',
          genres_exclude: JIKAN_EXCLUDED_GENRE_IDS,
        });
        if (genreMatch) params.set('genres', String(genreMatch.jikanId));
        if (filter === 'airing') params.set('status', 'airing');
        else if (filter === 'upcoming') params.set('status', 'upcoming');
        if (filter === 'favorite') params.set('order_by', 'score');
        else params.set('order_by', 'popularity');
        params.set('sort', 'desc');
        url = `${JIKAN_BASE_URL}/anime?${params.toString()}`;
      } else {
        const jikanFilter = filter === 'favorite' ? 'bypopularity' : filter;
        // Note: on Jikan v4 /top/anime, filter=byscore doesn't exist; omission sorts by score!
        url =
          filter === 'favorite'
            ? `${JIKAN_BASE_URL}/top/anime?limit=${limit}&sfw=true`
            : `${JIKAN_BASE_URL}/top/anime?filter=${jikanFilter}&limit=${limit}&sfw=true`;
      }

      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`Jikan status ${res.status}`);
      const json = await res.json();
      const safe = filterSafeAnimeList(json.data || []);
      if (safe.length === 0) throw new Error('Empty Jikan result');
      return safe;
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  })();

  const anilistJob = (async (): Promise<JikanAnime[]> => {
    await new Promise((r) => setTimeout(r, 250));
    const res = await fetchAniListMedia({
      filter,
      genre: cleanGenre || undefined,
      page: 1,
      limit,
    });
    if (res.data.length === 0) throw new Error('Empty AniList result');
    return res.data;
  })();

  try {
    const data = await Promise.any([jikanJob, anilistJob]);
    if (data.length > 0) {
      cache.set(cacheKey, { data, hasNextPage: false, totalItems: data.length, timestamp: Date.now() });
      return data;
    }
  } catch {
    // Both Jikan and AniList failed, try Kitsu fallback
  }

  try {
    let kitsuQuery = 'sort=-userCount';
    if (filter === 'airing') kitsuQuery = 'filter[status]=current&sort=-userCount';
    else if (filter === 'upcoming') kitsuQuery = 'filter[status]=upcoming&sort=-userCount';
    else if (filter === 'favorite') kitsuQuery = 'sort=-averageRating';
    if (cleanGenre) {
      kitsuQuery += `&filter[categories]=${encodeURIComponent(cleanGenre.toLowerCase())}`;
    }

    const res = await fetch(`${KITSU_BASE_URL}/anime?${kitsuQuery}&page[limit]=${limit}`, {
      signal: AbortSignal.timeout(4500),
    });
    if (res.ok) {
      const json = await res.json();
      const blockedIds = getBlockedAnimeIds();
      const items = (json.data || []).filter((item: any) => {
        const ageRating = String(item.attributes?.ageRating || '').toUpperCase();
        const id = Number(item.id || 0);
        return ageRating !== 'R18' && !(id && blockedIds.has(id));
      });
      const data = items.map(convertKitsuToJikan);
      if (data.length > 0) {
        cache.set(cacheKey, { data, hasNextPage: false, totalItems: data.length, timestamp: Date.now() });
        return data;
      }
    }
  } catch {
    // Fallback exhausted
  }

  return [];
}

/**
 * Fetch seasonal anime lineup for a specific season and year (e.g. 'spring', 2026).
 * Strictly excludes 18+, Girls Love, Boys Love, and Admin-blocked titles.
 */
export async function getSeasonalAnime(
  season: 'spring' | 'summer' | 'fall' | 'winter',
  year: number,
  limit = 24,
  genre?: string
): Promise<JikanAnime[]> {
  const cleanGenre = genre?.trim() || '';
  const cacheKey = `season:${season}:${year}:g=${cleanGenre.toLowerCase()}:${limit}`;

  if (cache.has(cacheKey)) {
    const cached = cache.get(cacheKey)!;
    if (Date.now() - cached.timestamp < CACHE_TTL) {
      return filterSafeAnimeList(cached.data);
    }
  }

  const anilistSeason = season.toUpperCase();
  const gql = `
    query ($season: MediaSeason, $seasonYear: Int, $genre: String, $perPage: Int) {
      Page(page: 1, perPage: $perPage) {
        media(
          season: $season
          seasonYear: $seasonYear
          genre: $genre
          type: ANIME
          isAdult: false
          genre_not_in: ["Ecchi", "Hentai"]
          sort: [POPULARITY_DESC]
        ) {
          id
          idMal
          isAdult
          title {
            romaji
            english
            native
          }
          coverImage {
            large
            extraLarge
            medium
          }
          format
          episodes
          status
          averageScore
          popularity
          genres
          tags {
            name
          }
          description
          season
          seasonYear
          startDate {
            year
          }
          studios(isMain: true) {
            nodes {
              name
            }
          }
          trailer {
            id
            site
          }
        }
      }
    }
  `;

  try {
    const variables: Record<string, unknown> = {
      season: anilistSeason,
      seasonYear: year,
      perPage: limit,
    };
    if (cleanGenre) variables.genre = cleanGenre;

    const res = await fetch(ANILIST_GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query: gql, variables }),
      signal: AbortSignal.timeout(5000),
    });

    if (res.ok) {
      const json = await res.json();
      const mediaList = json.data?.Page?.media || [];
      const data = mediaList.filter(isSafeAniListMedia).map(convertAniListMediaToJikan);
      if (data.length > 0) {
        cache.set(cacheKey, { data, hasNextPage: false, totalItems: data.length, timestamp: Date.now() });
        return data;
      }
    }
  } catch {
    // Fall back to Jikan seasons endpoint
  }

  try {
    const res = await fetch(
      `${JIKAN_BASE_URL}/seasons/${year}/${season}?sfw=true&limit=${limit}`,
      { signal: AbortSignal.timeout(4500) }
    );
    if (res.ok) {
      const json = await res.json();
      let data = filterSafeAnimeList(json.data || []);
      if (cleanGenre) {
        const gLower = cleanGenre.toLowerCase();
        data = data.filter((a) =>
          (a.genres || []).some((g) => g.name.toLowerCase() === gLower)
        );
      }
      if (data.length > 0) {
        cache.set(cacheKey, { data, hasNextPage: false, totalItems: data.length, timestamp: Date.now() });
        return data;
      }
    }
  } catch {
    // Exhausted
  }

  return [];
}

/**
 * Fetch full details for an anime by MAL ID
 */
export async function getAnimeDetails(id: number): Promise<JikanAnime | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);

    const url = `${JIKAN_BASE_URL}/anime/${id}/full`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (res.ok) {
      const json = await res.json();
      if (json.data && isSafeAnime(json.data)) return json.data;
    }
  } catch {
    // Jikan failed
  }

  try {
    const gql = `
      query ($idMal: Int) {
        Media(idMal: $idMal, type: ANIME) {
          id
          idMal
          isAdult
          title {
            romaji
            english
            native
          }
          coverImage {
            large
            extraLarge
            medium
          }
          format
          episodes
          status
          averageScore
          popularity
          genres
          tags {
            name
          }
          description
          season
          seasonYear
          startDate {
            year
          }
          studios(isMain: true) {
            nodes {
              name
            }
          }
          trailer {
            id
            site
          }
        }
      }
    `;

    const res = await fetch(ANILIST_GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        query: gql,
        variables: { idMal: id },
      }),
    });

    if (res.ok) {
      const json = await res.json();
      if (json.data?.Media && isSafeAniListMedia(json.data.Media)) {
        return convertAniListMediaToJikan(json.data.Media);
      }
    }
  } catch (err) {
    console.error(`Detail fetch error for anime ${id}:`, err);
  }

  return null;
}

/**
 * Fetch characters and production staff for an anime
 */
export async function getAnimeCharactersAndStaff(
  malId: number
): Promise<{ characters: AnimeCharacter[]; staff: AnimeStaff[] }> {
  if (!malId) return { characters: [], staff: [] };

  if (charStaffCache.has(malId)) {
    const cached = charStaffCache.get(malId)!;
    if (Date.now() - cached.timestamp < CACHE_TTL) {
      return {
        characters: cached.characters,
        staff: cached.staff,
      };
    }
  }

  try {
    const gql = `
      query ($idMal: Int) {
        Media(idMal: $idMal, type: ANIME) {
          characters(page: 1, perPage: 24, sort: [ROLE, RELEVANCE]) {
            edges {
              role
              node {
                id
                name {
                  full
                  native
                }
                image {
                  medium
                  large
                }
              }
              voiceActors(language: JAPANESE) {
                id
                name {
                  full
                }
                image {
                  medium
                }
                languageV2
              }
            }
          }
          staff(page: 1, perPage: 16, sort: [RELEVANCE]) {
            edges {
              role
              node {
                id
                name {
                  full
                  native
                }
                image {
                  medium
                  large
                }
              }
            }
          }
        }
      }
    `;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    const res = await fetch(ANILIST_GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        query: gql,
        variables: { idMal: malId },
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      const json = await res.json();
      const media = json.data?.Media;
      if (media) {
        const charEdges = media.characters?.edges || [];
        const staffEdges = media.staff?.edges || [];

        const characters: AnimeCharacter[] = charEdges.map((e: any) => ({
          id: e.node.id,
          name: e.node.name?.full || 'Unknown Character',
          nativeName: e.node.name?.native || null,
          role: e.role || 'SUPPORTING',
          image: e.node.image?.large || e.node.image?.medium || '',
          voiceActor: e.voiceActors?.[0]
            ? {
                id: e.voiceActors[0].id,
                name: e.voiceActors[0].name?.full || 'Unknown Seiyuu',
                image: e.voiceActors[0].image?.medium || null,
                language: e.voiceActors[0].languageV2 || 'Japanese',
              }
            : null,
        }));

        const staff: AnimeStaff[] = staffEdges.map((e: any) => ({
          id: e.node.id,
          name: e.node.name?.full || 'Unknown Staff',
          nativeName: e.node.name?.native || null,
          role: e.role || 'Production Staff',
          image: e.node.image?.medium || e.node.image?.large || null,
        }));

        if (characters.length > 0 || staff.length > 0) {
          charStaffCache.set(malId, { characters, staff, timestamp: Date.now() });
          return { characters, staff };
        }
      }
    }
  } catch {
    // AniList query error or timeout, proceed to Jikan fallback
  }

  try {
    const [cRes, sRes] = await Promise.allSettled([
      fetch(`${JIKAN_BASE_URL}/anime/${malId}/characters`, { signal: AbortSignal.timeout(3000) }),
      fetch(`${JIKAN_BASE_URL}/anime/${malId}/staff`, { signal: AbortSignal.timeout(3000) }),
    ]);

    let characters: AnimeCharacter[] = [];
    let staff: AnimeStaff[] = [];

    if (cRes.status === 'fulfilled' && cRes.value.ok) {
      const cJson = await cRes.value.json();
      const rawChars = cJson.data || [];
      characters = rawChars.slice(0, 24).map((item: any) => {
        const va = item.voice_actors?.find((v: any) => v.language === 'Japanese') || item.voice_actors?.[0];
        return {
          id: item.character?.mal_id || Math.random(),
          name: item.character?.name || 'Unknown Character',
          nativeName: null,
          role: item.role ? item.role.toUpperCase() : 'SUPPORTING',
          image: item.character?.images?.jpg?.image_url || '',
          voiceActor: va
            ? {
                id: va.person?.mal_id,
                name: va.person?.name,
                image: va.person?.images?.jpg?.image_url,
                language: va.language || 'Japanese',
              }
            : null,
        };
      });
    }

    if (sRes.status === 'fulfilled' && sRes.value.ok) {
      const sJson = await sRes.value.json();
      const rawStaff = sJson.data || [];
      staff = rawStaff.slice(0, 16).map((item: any) => ({
        id: item.person?.mal_id || Math.random(),
        name: item.person?.name || 'Unknown Staff',
        nativeName: null,
        role: Array.isArray(item.positions) ? item.positions.join(', ') : item.positions || 'Staff',
        image: item.person?.images?.jpg?.image_url || null,
      }));
    }

    if (characters.length > 0 || staff.length > 0) {
      charStaffCache.set(malId, { characters, staff, timestamp: Date.now() });
      return { characters, staff };
    }
  } catch (err) {
    console.error(`Characters/staff fetch error for anime ${malId}:`, err);
  }

  return { characters: [], staff: [] };
}

/**
 * Get cached Indonesian synopsis translation or request translation from server proxy
 */
export function getCachedTranslatedSynopsis(malId: number): string | null {
  try {
    const raw = localStorage.getItem(SYNOPSIS_ID_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return map[String(malId)] || null;
  } catch {
    return null;
  }
}

const inFlightClientTranslations = new Map<number, Promise<string>>();
let translationCooldownUntil = 0;

export async function translateSynopsisToIndonesian(
  malId: number,
  title: string,
  synopsis: string,
  signal?: AbortSignal
): Promise<string> {
  const cached = getCachedTranslatedSynopsis(malId);
  if (cached) return cached;

  const remainingCooldownSec = Math.ceil((translationCooldownUntil - Date.now()) / 1000);
  if (remainingCooldownSec > 0) {
    throw new Error(`Batas terjemahan sementara tercapai. Coba lagi dalam ${remainingCooldownSec} detik.`);
  }

  const existing = inFlightClientTranslations.get(malId);
  if (existing) {
    return existing;
  }

  const promise = (async () => {
    const res = await fetch('/api/translate-synopsis', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ malId, title, synopsis }),
      signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 429) {
        const retrySec = Number(data.retryAfterSec) || 60;
        translationCooldownUntil = Date.now() + retrySec * 1000;
        throw new Error(
          data.error || `Batas terjemahan sementara tercapai. Silakan coba lagi dalam ${retrySec} detik.`
        );
      }
      throw new Error(data.error || 'Gagal menerjemahkan sinopsis.');
    }

    const translated = String(data.translatedText || '').trim();
    if (!translated) {
      throw new Error('Terjemahan sinopsis kosong.');
    }

    try {
      const raw = localStorage.getItem(SYNOPSIS_ID_CACHE_KEY);
      const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
      const keys = Object.keys(map);
      if (keys.length > 150) {
        delete map[keys[0]];
      }
      map[String(malId)] = translated;
      localStorage.setItem(SYNOPSIS_ID_CACHE_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage quota issues
    }

    return translated;
  })();

  inFlightClientTranslations.set(malId, promise);
  promise.finally(() => {
    inFlightClientTranslations.delete(malId);
  });

  return promise;
}

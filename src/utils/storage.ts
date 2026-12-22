import { CollectionItem, TierRank, WatchStatus } from '../types';

const STORAGE_KEY = 'anime_vault_user_collection_v1';

export const INITIAL_SAMPLE_COLLECTION: CollectionItem[] = [
  {
    mal_id: 16498,
    title: 'Shingeki no Kyojin',
    title_english: 'Attack on Titan',
    image_url: 'https://cdn.myanimelist.net/images/anime/10/47347.jpg',
    score: 8.55,
    user_rating: 10,
    user_notes: 'Plot twist dan animasinya luar biasa epik!',
    status: 'watched',
    tier: 'S',
    episodes_watched: 25,
    total_episodes: 25,
    genres: ['Action', 'Drama', 'Fantasy', 'Suspense'],
    studios: ['Wit Studio'],
    synopsis: 'Centuries ago, mankind was slaughtered to near extinction by monstrous humanoid creatures called Titans...',
    year: 2013,
    season: 'spring',
    type: 'TV',
    url: 'https://myanimelist.net/anime/16498/Shingeki_no_Kyojin',
    added_at: Date.now() - 86400000 * 10,
    updated_at: Date.now() - 86400000 * 10,
  },
  {
    mal_id: 5114,
    title: 'Fullmetal Alchemist: Brotherhood',
    title_english: 'Fullmetal Alchemist: Brotherhood',
    image_url: 'https://cdn.myanimelist.net/images/anime/1208/94745.jpg',
    score: 9.09,
    user_rating: 10,
    user_notes: 'Salah satu anime terbaik sepanjang masa. Alur cerita dan karakter sangat solid.',
    status: 'watched',
    tier: 'S',
    episodes_watched: 64,
    total_episodes: 64,
    genres: ['Action', 'Adventure', 'Drama', 'Fantasy'],
    studios: ['Bones'],
    synopsis: 'After a horrific alchemy experiment goes wrong in the Elric household, brothers Edward and Alphonse...',
    year: 2009,
    season: 'spring',
    type: 'TV',
    url: 'https://myanimelist.net/anime/5114/Fullmetal_Alchemist__Brotherhood',
    added_at: Date.now() - 86400000 * 8,
    updated_at: Date.now() - 86400000 * 8,
  },
  {
    mal_id: 52991,
    title: 'Sousou no Frieren',
    title_english: 'Frieren: Beyond Journey\'s End',
    image_url: 'https://cdn.myanimelist.net/images/anime/1015/138006.jpg',
    score: 9.32,
    user_rating: 10,
    user_notes: 'Visual indah, cerita menenangkan namun emosional.',
    status: 'watching',
    tier: 'S',
    episodes_watched: 22,
    total_episodes: 28,
    genres: ['Adventure', 'Drama', 'Fantasy'],
    studios: ['Madhouse'],
    synopsis: 'The demon king has been defeated, and the victorious hero party returns home before disbanding...',
    year: 2023,
    season: 'fall',
    type: 'TV',
    url: 'https://myanimelist.net/anime/52991/Sousou_no_Frieren',
    added_at: Date.now() - 86400000 * 5,
    updated_at: Date.now() - 86400000 * 2,
  },
  {
    mal_id: 38000,
    title: 'Kimetsu no Yaiba',
    title_english: 'Demon Slayer: Kimetsu no Yaiba',
    image_url: 'https://cdn.myanimelist.net/images/anime/1286/99889.jpg',
    score: 8.48,
    user_rating: 9,
    user_notes: 'Animasi Ufotable tidak pernah mengecewakan!',
    status: 'watched',
    tier: 'A',
    episodes_watched: 26,
    total_episodes: 26,
    genres: ['Action', 'Fantasy'],
    studios: ['ufotable'],
    synopsis: 'Ever since the death of his father, the burden of supporting the family has fallen upon Tanjirou Kamado\'s shoulders...',
    year: 2019,
    season: 'spring',
    type: 'TV',
    url: 'https://myanimelist.net/anime/38000/Kimetsu_no_Yaiba',
    added_at: Date.now() - 86400000 * 4,
    updated_at: Date.now() - 86400000 * 4,
  },
  {
    mal_id: 40748,
    title: 'Jujutsu Kaisen',
    title_english: 'Jujutsu Kaisen',
    image_url: 'https://cdn.myanimelist.net/images/anime/1171/109222.jpg',
    score: 8.58,
    user_rating: 9,
    user_notes: 'Koreografi pertarungan dan karakter Gojo Satoru sangat keren.',
    status: 'watched',
    tier: 'A',
    episodes_watched: 24,
    total_episodes: 24,
    genres: ['Action', 'Fantasy'],
    studios: ['MAPPA'],
    synopsis: 'Idly indulging in baseless paranormal activities with the Occult Club, high schooler Yuuji Itadori...',
    year: 2020,
    season: 'fall',
    type: 'TV',
    url: 'https://myanimelist.net/anime/40748/Jujutsu_Kaisen',
    added_at: Date.now() - 86400000 * 3,
    updated_at: Date.now() - 86400000 * 3,
  },
  {
    mal_id: 54492,
    title: 'Kusuriya no Hitorigoto',
    title_english: 'The Apothecary Diaries',
    image_url: 'https://cdn.myanimelist.net/images/anime/1708/138033.jpg',
    score: 8.87,
    user_rating: 9,
    user_notes: 'Misteri medis istana yang pintar dan Maomao sangat karismatik.',
    status: 'watching',
    tier: 'B',
    episodes_watched: 18,
    total_episodes: 24,
    genres: ['Drama', 'Mystery'],
    studios: ['TOHO animation STUDIO', 'OLM'],
    synopsis: 'Maomao, an apothecary\'s daughter, has been plucked from her peaceful life and sold to the lowest echelons of the imperial palace...',
    year: 2023,
    season: 'fall',
    type: 'TV',
    url: 'https://myanimelist.net/anime/54492/Kusuriya_no_Hitorigoto',
    added_at: Date.now() - 86400000 * 2,
    updated_at: Date.now() - 86400000 * 1,
  },
  {
    mal_id: 21,
    title: 'One Piece',
    title_english: 'One Piece',
    image_url: 'https://cdn.myanimelist.net/images/anime/1244/138851.jpg',
    score: 8.72,
    user_rating: 10,
    user_notes: 'Petualangan tiada henti, world building terbaik!',
    status: 'watching',
    tier: 'S',
    episodes_watched: 1095,
    total_episodes: null,
    genres: ['Action', 'Adventure', 'Fantasy'],
    studios: ['Toei Animation'],
    synopsis: 'Barely surviving in a barrel after passing through a terrible whirlpool at sea, carefree Monkey D. Luffy...',
    year: 1999,
    season: 'fall',
    type: 'TV',
    url: 'https://myanimelist.net/anime/21/One_Piece',
    added_at: Date.now() - 86400000 * 15,
    updated_at: Date.now() - 86400000 * 1,
  },
  {
    mal_id: 57334,
    title: 'Dandadan',
    title_english: 'DAN DA DAN',
    image_url: 'https://cdn.myanimelist.net/images/anime/1584/143719.jpg',
    score: 8.65,
    status: 'plan_to_watch',
    tier: 'none',
    episodes_watched: 0,
    total_episodes: 12,
    genres: ['Action', 'Comedy', 'Supernatural'],
    studios: ['Science SARU'],
    synopsis: 'Momo Ayase strikes up an unusual friendship with her school\'s UFO fanatic, whom she nicknames "Okarun"...',
    year: 2024,
    season: 'fall',
    type: 'TV',
    url: 'https://myanimelist.net/anime/57334/Dandadan',
    added_at: Date.now() - 86400000 * 1,
    updated_at: Date.now() - 86400000 * 1,
  }
];

export function getSavedCollection(): CollectionItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      // Return initial curated sample list for immediate enjoyment
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_SAMPLE_COLLECTION));
      return INITIAL_SAMPLE_COLLECTION;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      let migrated = false;
      const repaired = parsed.map((item: CollectionItem) => {
        if (!item) return item;
        if (
          item.image_url?.includes('1429/145946.jpg') ||
          (item.mal_id === 53887 && item.title?.toLowerCase() === 'dandadan')
        ) {
          migrated = true;
          return {
            ...item,
            mal_id: 57334,
            total_episodes: item.total_episodes ?? 12,
            image_url: 'https://cdn.myanimelist.net/images/anime/1584/143719.jpg',
            url: 'https://myanimelist.net/anime/57334/Dandadan',
          };
        }
        if (
          item.mal_id === 54595 &&
          item.title?.toLowerCase().includes('kusuriya')
        ) {
          migrated = true;
          return {
            ...item,
            mal_id: 54492,
            url: 'https://myanimelist.net/anime/54492/Kusuriya_no_Hitorigoto',
          };
        }
        if (item.mal_id === 57334 && !item.total_episodes) {
          migrated = true;
          return {
            ...item,
            total_episodes: 12,
          };
        }
        return item;
      });
      if (migrated) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(repaired));
      }
      return repaired;
    }
    return INITIAL_SAMPLE_COLLECTION;
  } catch (e) {
    console.error('Error reading localStorage:', e);
    return INITIAL_SAMPLE_COLLECTION;
  }
}

export function saveCollectionToStorage(items: CollectionItem[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    return true;
  } catch (e) {
    console.error('Error saving to localStorage:', e);
    return false;
  }
}

export function exportCollectionToJSON(items: CollectionItem[]): string {
  return JSON.stringify(
    {
      appName: 'AnimeVault',
      exportedAt: new Date().toISOString(),
      itemCount: items.length,
      collection: items,
    },
    null,
    2
  );
}

export function parseImportJSON(jsonText: string): CollectionItem[] {
  try {
    const parsed = JSON.parse(jsonText);
    const list = Array.isArray(parsed) ? parsed : parsed.collection;
    if (!Array.isArray(list)) {
      throw new Error('Format JSON tidak valid. Harus berisi array koleksi anime.');
    }
    // Validate essential fields
    return list.map((item: any) => ({
      mal_id: Number(item.mal_id) || Math.floor(Math.random() * 1000000),
      title: String(item.title || 'Anime Tanpa Judul'),
      title_english: item.title_english ? String(item.title_english) : undefined,
      image_url: String(item.image_url || ''),
      score: typeof item.score === 'number' ? item.score : null,
      user_rating: typeof item.user_rating === 'number' ? item.user_rating : undefined,
      user_notes: item.user_notes ? String(item.user_notes) : undefined,
      status: (['watched', 'watching', 'plan_to_watch'].includes(item.status) ? item.status : 'plan_to_watch') as WatchStatus,
      tier: (['S', 'A', 'B', 'C', 'D', 'none'].includes(item.tier) ? item.tier : 'none') as TierRank,
      episodes_watched: typeof item.episodes_watched === 'number' ? item.episodes_watched : 0,
      total_episodes: typeof item.total_episodes === 'number' ? item.total_episodes : null,
      genres: Array.isArray(item.genres) ? item.genres : [],
      studios: Array.isArray(item.studios) ? item.studios : [],
      synopsis: item.synopsis ? String(item.synopsis) : '',
      year: typeof item.year === 'number' ? item.year : null,
      season: item.season ? String(item.season) : null,
      type: item.type ? String(item.type) : 'TV',
      url: item.url ? String(item.url) : undefined,
      trailer_embed_url: item.trailer_embed_url ? String(item.trailer_embed_url) : null,
      added_at: typeof item.added_at === 'number' ? item.added_at : Date.now(),
      updated_at: Date.now(),
    }));
  } catch (e: any) {
    throw new Error(e.message || 'Gagal membaca file JSON');
  }
}

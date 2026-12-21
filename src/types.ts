export type WatchStatus = 'watched' | 'watching' | 'plan_to_watch';

export type TierRank = 'S' | 'A' | 'B' | 'C' | 'D' | 'none';

export type SeasonTheme = 'spring' | 'summer' | 'fall' | 'winter';
export type SeasonPreference = 'auto' | SeasonTheme;

export interface JikanGenre {
  mal_id: number;
  type: string;
  name: string;
}

export interface JikanStudio {
  mal_id: number;
  name: string;
}

export interface JikanAnime {
  mal_id: number;
  url: string;
  images: {
    jpg: {
      image_url: string;
      small_image_url: string;
      large_image_url: string;
    };
    webp?: {
      image_url: string;
      small_image_url: string;
      large_image_url: string;
    };
  };
  trailer?: {
    youtube_id?: string | null;
    url?: string | null;
    embed_url?: string | null;
  };
  title: string;
  title_english?: string | null;
  title_japanese?: string | null;
  type?: string;
  source?: string;
  episodes?: number | null;
  status?: string;
  airing?: boolean;
  rating?: string | null;
  score?: number | null;
  scored_by?: number | null;
  rank?: number | null;
  popularity?: number | null;
  synopsis?: string | null;
  season?: string | null;
  year?: number | null;
  studios?: JikanStudio[];
  genres?: JikanGenre[];
}

export interface CollectionItem {
  mal_id: number;
  title: string;
  title_english?: string | null;
  image_url: string;
  score?: number | null;
  user_rating?: number; // 1-10
  user_notes?: string;
  status: WatchStatus;
  tier: TierRank;
  episodes_watched?: number;
  total_episodes?: number | null;
  genres: string[];
  studios?: string[];
  synopsis?: string;
  year?: number | null;
  season?: string | null;
  type?: string;
  url?: string;
  trailer_embed_url?: string | null;
  added_at: number;
  updated_at: number;
}

export interface TierConfig {
  id: TierRank;
  name: string;
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  textColor: string;
  description: string;
}

export interface AnimeVoiceActor {
  id?: number;
  name: string;
  image?: string | null;
  language?: string;
}

export interface AnimeCharacter {
  id: number;
  name: string;
  nativeName?: string | null;
  role: string; // 'MAIN' | 'SUPPORTING'
  image: string;
  voiceActor?: AnimeVoiceActor | null;
}

export interface AnimeStaff {
  id: number;
  name: string;
  nativeName?: string | null;
  role: string;
  image?: string | null;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: string;
}

export interface QuizLeaderboardEntry {
  id: string;
  quizKey: string;
  quizTitle: string;
  userId: string;
  playerName: string;
  playerPhoto: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  accuracy: number;
  bestStreak: number;
  durationSec: number;
  createdAtMs: number;
}

export type AuthRole = 'guest' | 'user' | 'admin';

export interface AppSession {
  role: AuthRole;
  isDemo: boolean;
  uid: string | null;
  displayName: string;
  email: string | null;
  photoURL: string;
}

export type ActiveTab = 'search' | 'collection' | 'tierlist' | 'quiz' | 'stats' | 'admin';

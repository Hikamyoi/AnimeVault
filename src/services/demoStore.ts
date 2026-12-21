import { AppSession, QuizLeaderboardEntry } from '../types';

const DEMO_SESSION_KEY = 'anime_vault_demo_session_v1';
const DEMO_SCORES_KEY = 'anime_vault_demo_scores_v1';
const DEMO_HIDDEN_SCORES_KEY = 'anime_vault_demo_hidden_scores_v1';

export const ADMIN_EMAIL = 'hikammuhammad0209@gmail.com';

export const GUEST_SESSION: AppSession = {
  role: 'guest',
  isDemo: false,
  uid: null,
  displayName: 'Guest',
  email: null,
  photoURL: '',
};

export function createDemoSession(role: 'user' | 'admin'): AppSession {
  if (role === 'admin') {
    return {
      role: 'admin',
      isDemo: true,
      uid: 'demo_admin_tester',
      displayName: 'Admin Testing',
      email: 'admin-testing@local.demo',
      photoURL: '',
    };
  }
  return {
    role: 'user',
    isDemo: true,
    uid: 'demo_user_tester',
    displayName: 'User Testing',
    email: 'user-testing@local.demo',
    photoURL: '',
  };
}

export function getSavedDemoSession(): AppSession | null {
  try {
    const raw = localStorage.getItem(DEMO_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppSession;
    if (parsed && parsed.isDemo && (parsed.role === 'user' || parsed.role === 'admin')) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveDemoSession(session: AppSession | null): void {
  try {
    if (!session || !session.isDemo) {
      localStorage.removeItem(DEMO_SESSION_KEY);
      return;
    }
    localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage issues
  }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage issues
  }
}

// --- Demo Quiz Scores ---
export function getDemoQuizScores(quizKey?: string): QuizLeaderboardEntry[] {
  const all = readJson<QuizLeaderboardEntry[]>(DEMO_SCORES_KEY, []);
  if (!quizKey) return all;
  return all.filter((s) => s.quizKey === quizKey);
}

export function addDemoQuizScore(
  session: AppSession,
  input: {
    quizKey: string;
    quizTitle: string;
    score: number;
    correctCount: number;
    totalQuestions: number;
    accuracy: number;
    bestStreak: number;
    durationSec: number;
  }
): QuizLeaderboardEntry {
  const entry: QuizLeaderboardEntry = {
    id: `demo_qs_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    quizKey: input.quizKey,
    quizTitle: input.quizTitle,
    userId: session.uid || 'demo_user_tester',
    playerName: `${session.displayName} (Demo)`,
    playerPhoto: session.photoURL,
    score: input.score,
    correctCount: input.correctCount,
    totalQuestions: input.totalQuestions,
    accuracy: input.accuracy,
    bestStreak: input.bestStreak,
    durationSec: input.durationSec,
    createdAtMs: Date.now(),
  };
  const all = [entry, ...getDemoQuizScores()];
  writeJson(DEMO_SCORES_KEY, all);
  return entry;
}

export function deleteDemoQuizScore(scoreId: string): void {
  const remaining = getDemoQuizScores().filter((s) => s.id !== scoreId);
  writeJson(DEMO_SCORES_KEY, remaining);
}

export function getHiddenScoreIds(): string[] {
  return readJson<string[]>(DEMO_HIDDEN_SCORES_KEY, []);
}

export function hideScoreLocallyForDemoAdmin(scoreId: string): void {
  const set = new Set(getHiddenScoreIds());
  set.add(scoreId);
  writeJson(DEMO_HIDDEN_SCORES_KEY, Array.from(set));
}

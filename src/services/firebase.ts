import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  setDoc,
  deleteDoc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { QuizLeaderboardEntry } from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validate connection on initial boot
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export function subscribeAuth(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function registerWithEmail(
  name: string,
  email: string,
  password: string
): Promise<User> {
  const cleanName = name.trim().slice(0, 80);
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (cleanName) {
    await updateProfile(cred.user, { displayName: cleanName });
    await cred.user.reload().catch(() => {});
  }
  return auth.currentUser || cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof (val as { toMillis?: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

// --- Quiz Leaderboard Functions ---
export async function submitQuizScore(input: {
  quizKey: string;
  quizTitle: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  accuracy: number;
  bestStreak: number;
  durationSec: number;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Silakan masuk dengan Google untuk menyimpan skor ke leaderboard.');

  const scoreId = generateSafeId('qs');
  const path = `quiz_scores/${scoreId}`;

  const safeQuizKey = input.quizKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'global';
  const totalQuestions = Math.min(20, Math.max(1, Math.trunc(input.totalQuestions)));
  const correctCount = Math.min(totalQuestions, Math.max(0, Math.trunc(input.correctCount)));
  const score = Math.min(10000, Math.max(0, Math.trunc(input.score)));
  const accuracy = Math.min(100, Math.max(0, Math.trunc(input.accuracy)));
  const bestStreak = Math.min(totalQuestions, Math.max(0, Math.trunc(input.bestStreak)));
  const durationSec = Math.min(3600, Math.max(1, Math.trunc(input.durationSec)));

  try {
    await setDoc(doc(db, 'quiz_scores', scoreId), {
      quizKey: safeQuizKey,
      quizTitle: input.quizTitle.trim().slice(0, 150) || 'Kuis Anime',
      userId: user.uid,
      playerName: (user.displayName || 'Pemain Kuis').trim().slice(0, 80),
      playerPhoto: (user.photoURL || '').trim().slice(0, 500),
      score,
      correctCount,
      totalQuestions,
      accuracy,
      bestStreak,
      durationSec,
      createdAt: serverTimestamp(),
    });
    return scoreId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchQuizLeaderboard(quizKey: string): Promise<QuizLeaderboardEntry[]> {
  const path = 'quiz_scores';
  const safeQuizKey = quizKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'global';
  try {
    const q = query(collection(db, path), where('quizKey', '==', safeQuizKey), limit(100));
    const snap = await getDocs(q);
    const items: QuizLeaderboardEntry[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        quizKey: String(data.quizKey || safeQuizKey),
        quizTitle: String(data.quizTitle || 'Kuis Anime'),
        userId: String(data.userId || ''),
        playerName: String(data.playerName || 'Pemain'),
        playerPhoto: String(data.playerPhoto || ''),
        score: Number(data.score || 0),
        correctCount: Number(data.correctCount || 0),
        totalQuestions: Number(data.totalQuestions || 5),
        accuracy: Number(data.accuracy || 0),
        bestStreak: Number(data.bestStreak || 0),
        durationSec: Number(data.durationSec || 0),
        createdAtMs: tsToMs(data.createdAt),
      };
    });

    items.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
      return a.durationSec - b.durationSec;
    });

    return items.slice(0, 25);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function deleteQuizScore(scoreId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Silakan masuk terlebih dahulu.');

  const path = `quiz_scores/${scoreId}`;
  try {
    await deleteDoc(doc(db, 'quiz_scores', scoreId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchAllQuizScores(): Promise<QuizLeaderboardEntry[]> {
  const path = 'quiz_scores';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        quizKey: String(data.quizKey || 'global'),
        quizTitle: String(data.quizTitle || 'Kuis Anime'),
        userId: String(data.userId || ''),
        playerName: String(data.playerName || 'Pemain'),
        playerPhoto: String(data.playerPhoto || ''),
        score: Number(data.score || 0),
        correctCount: Number(data.correctCount || 0),
        totalQuestions: Number(data.totalQuestions || 5),
        accuracy: Number(data.accuracy || 0),
        bestStreak: Number(data.bestStreak || 0),
        durationSec: Number(data.durationSec || 0),
        createdAtMs: tsToMs(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchRecentQuizTopics(): Promise<Array<{ quizKey: string; quizTitle: string; attempts: number }>> {
  const path = 'quiz_scores';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    const map = new Map<string, { quizKey: string; quizTitle: string; attempts: number }>();

    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      const key = String(data.quizKey || 'global');
      const title = String(data.quizTitle || 'Kuis Semua Anime (Global)');
      const existing = map.get(key);
      if (existing) {
        existing.attempts += 1;
      } else {
        map.set(key, { quizKey: key, quizTitle: title, attempts: 1 });
      }
    }

    return Array.from(map.values());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  AppSession,
  CollectionItem,
  JikanAnime,
  QuizQuestion,
  QuizLeaderboardEntry,
} from '../types';
import { searchAnime } from '../services/jikanApi';
import {
  generateLiveGlobalTrivia,
  generateLiveAnimeTrivia,
} from '../services/triviaGenerator';
import {
  fetchQuizLeaderboard,
  fetchRecentQuizTopics,
  submitQuizScore,
  deleteQuizScore,
} from '../services/firebase';
import {
  getDemoQuizScores,
  addDemoQuizScore,
  deleteDemoQuizScore,
  getHiddenScoreIds,
  hideScoreLocallyForDemoAdmin,
} from '../services/demoStore';
import {
  Gamepad2,
  Trophy,
  Globe,
  Film,
  Search,
  Play,
  CheckCircle2,
  XCircle,
  Volume2,
  VolumeX,
  RotateCcw,
  Timer,
  Flame,
  LogIn,
  ArrowRight,
  Medal,
  User as UserIcon,
  Info,
  Trash2,
} from 'lucide-react';

interface QuizArenaProps {
  session: AppSession;
  onOpenAuth: () => void;
  collection: CollectionItem[];
  onNotify?: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

type GameState = 'TITLE_MENU' | 'LOADING_QUIZ' | 'PLAYING' | 'GAME_OVER';

// Gentle Web Audio API sound FX
function playTone(type: 'correct' | 'wrong' | 'finish', muted: boolean) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (type === 'correct') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.12);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (type === 'wrong') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.18);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.24);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.1);
      osc.frequency.setValueAtTime(783.99, now + 0.2);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.start(now);
      osc.stop(now + 0.45);
    }
  } catch {
    // Ignore audio context issues
  }
}

export const QuizArena: React.FC<QuizArenaProps> = ({
  session,
  onOpenAuth,
  collection,
  onNotify,
}) => {
  const isAuthenticated = session.role !== 'guest';
  const isAdmin = session.role === 'admin';
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [quizMode, setQuizMode] = useState<'global' | 'anime'>('global');
  const [questionCount, setQuestionCount] = useState<5 | 10>(5);
  const [muted, setMuted] = useState(false);

  // Selected anime for anime-specific quiz
  const [selectedAnime, setSelectedAnime] = useState<{
    mal_id: number;
    title: string;
    image_url?: string;
    synopsis?: string;
    genres?: string[];
  } | null>(null);
  const [animeQuery, setAnimeQuery] = useState('');
  const [animeResults, setAnimeResults] = useState<JikanAnime[]>([]);
  const [searchingAnime, setSearchingAnime] = useState(false);

  // Active gameplay state
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [quizSourceNote, setQuizSourceNote] = useState<string | null>(null);
  const questionStartRef = useRef<number>(Date.now());

  // Leaderboard state
  const activeQuizKey =
    quizMode === 'anime' && selectedAnime ? `anime_${selectedAnime.mal_id}` : 'global';
  const activeQuizTitle =
    quizMode === 'anime' && selectedAnime
      ? selectedAnime.title
      : 'Semua Anime (Global)';

  const [leaderboardKey, setLeaderboardKey] = useState<string>('global');
  const [leaderboardTitle, setLeaderboardTitle] = useState<string>('Semua Anime (Global)');
  const [leaderboard, setLeaderboard] = useState<QuizLeaderboardEntry[]>([]);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);
  const [recentTopics, setRecentTopics] = useState<Array<{ quizKey: string; quizTitle: string; attempts: number }>>([]);
  const [scoreSaved, setScoreSaved] = useState(false);
  const [savingScore, setSavingScore] = useState(false);

  // Keep leaderboard synced with selected quiz topic
  useEffect(() => {
    setLeaderboardKey(activeQuizKey);
    setLeaderboardTitle(activeQuizTitle);
  }, [activeQuizKey, activeQuizTitle]);

  const loadLeaderboard = async (key: string) => {
    setLoadingLeaderboard(true);
    try {
      const liveEntries = await fetchQuizLeaderboard(key).catch(() => []);
      const demoEntries = getDemoQuizScores(key);
      const hiddenSet = new Set(session.isDemo ? getHiddenScoreIds() : []);

      const merged = [...demoEntries, ...liveEntries]
        .filter((e) => !hiddenSet.has(e.id))
        .sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
          return a.durationSec - b.durationSec;
        })
        .slice(0, 25);

      setLeaderboard(merged);
    } catch {
      setLeaderboard(getDemoQuizScores(key));
    } finally {
      setLoadingLeaderboard(false);
    }
  };

  const loadRecentTopics = async () => {
    try {
      const liveTopics = await fetchRecentQuizTopics().catch(() => []);
      const map = new Map<string, { quizKey: string; quizTitle: string; attempts: number }>();

      for (const t of liveTopics) {
        map.set(t.quizKey, { ...t });
      }
      for (const d of getDemoQuizScores()) {
        const existing = map.get(d.quizKey);
        if (existing) existing.attempts += 1;
        else map.set(d.quizKey, { quizKey: d.quizKey, quizTitle: d.quizTitle, attempts: 1 });
      }
      setRecentTopics(Array.from(map.values()));
    } catch {
      setRecentTopics([]);
    }
  };

  useEffect(() => {
    loadLeaderboard(leaderboardKey);
  }, [leaderboardKey, session.isDemo]);

  useEffect(() => {
    loadRecentTopics();
  }, [session.isDemo]);

  // Search anime for specific quiz
  useEffect(() => {
    const q = animeQuery.trim();
    if (!q) {
      setAnimeResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingAnime(true);
      try {
        const res = await searchAnime(q, 1, 6);
        setAnimeResults(res.data);
      } catch {
        setAnimeResults([]);
      } finally {
        setSearchingAnime(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [animeQuery]);

  // Game elapsed timer
  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const interval = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [gameState]);

  const startQuiz = async () => {
    if (quizMode === 'anime' && !selectedAnime) {
      onNotify?.('error', 'Pilih Anime Dulu', 'Pilih atau cari judul anime yang ingin dijadikan kuis.');
      return;
    }

    setQuizError(null);
    setQuizSourceNote(null);
    setGameState('LOADING_QUIZ');
    setScoreSaved(false);

    let generated: QuizQuestion[] = [];
    let usedFallback = false;

    try {
      const res = await fetch('/api/quiz/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: quizMode,
          animeTitle: selectedAnime?.title,
          animeSynopsis: selectedAnime?.synopsis,
          animeGenres: selectedAnime?.genres,
          count: questionCount,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.questions) && data.questions.length > 0) {
        generated = data.questions;
      } else {
        usedFallback = true;
      }
    } catch {
      usedFallback = true;
    }

    if (usedFallback || generated.length === 0) {
      try {
        if (quizMode === 'anime' && selectedAnime) {
          generated = await generateLiveAnimeTrivia(selectedAnime, questionCount);
        } else {
          generated = await generateLiveGlobalTrivia(questionCount);
        }
        setQuizSourceNote(
          'Mode Kuis Database Anime (AniList/Jikan) aktif karena kuota pembuatan soal otomatis sedang terbatas.'
        );
      } catch (fallbackErr: unknown) {
        setQuizError(
          fallbackErr instanceof Error
            ? fallbackErr.message
            : 'Gagal menyiapkan soal kuis. Periksa koneksi internet Anda lalu coba lagi.'
        );
        setGameState('TITLE_MENU');
        return;
      }
    }

    if (generated.length === 0) {
      setQuizError('Soal kuis belum tersedia untuk topik ini.');
      setGameState('TITLE_MENU');
      return;
    }

    setQuestions(generated);
    setCurrentIndex(0);
    setSelectedOption(null);
    setScore(0);
    setCorrectCount(0);
    setStreak(0);
    setBestStreak(0);
    setElapsedSec(0);
    questionStartRef.current = Date.now();
    setGameState('PLAYING');
  };

  const handleSelectAnswer = (optIdx: number) => {
    if (selectedOption !== null || gameState !== 'PLAYING') return;
    const currentQ = questions[currentIndex];
    if (!currentQ) return;

    setSelectedOption(optIdx);
    const isCorrect = optIdx === currentQ.correctIndex;
    const secondsSpent = (Date.now() - questionStartRef.current) / 1000;

    if (isCorrect) {
      playTone('correct', muted);
      const nextStreak = streak + 1;
      const speedBonus = Math.max(0, Math.round(50 - secondsSpent * 2));
      const streakBonus = Math.min(100, (nextStreak - 1) * 25);
      const earned = 100 + speedBonus + streakBonus;

      setScore((prev) => prev + earned);
      setCorrectCount((prev) => prev + 1);
      setStreak(nextStreak);
      setBestStreak((prev) => Math.max(prev, nextStreak));
    } else {
      playTone('wrong', muted);
      setStreak(0);
    }
  };

  const saveResultToLeaderboard = async (
    finalScore: number,
    finalCorrect: number,
    totalQ: number,
    finalBestStreak: number,
    finalSec: number
  ) => {
    if (!isAuthenticated) return;
    setSavingScore(true);
    try {
      const accuracy = Math.round((finalCorrect / Math.max(1, totalQ)) * 100);
      if (session.isDemo) {
        addDemoQuizScore(session, {
          quizKey: activeQuizKey,
          quizTitle: activeQuizTitle,
          score: finalScore,
          correctCount: finalCorrect,
          totalQuestions: totalQ,
          accuracy,
          bestStreak: finalBestStreak,
          durationSec: Math.max(1, finalSec),
        });
      } else {
        await submitQuizScore({
          quizKey: activeQuizKey,
          quizTitle: activeQuizTitle,
          score: finalScore,
          correctCount: finalCorrect,
          totalQuestions: totalQ,
          accuracy,
          bestStreak: finalBestStreak,
          durationSec: Math.max(1, finalSec),
        });
      }
      setScoreSaved(true);
      await loadLeaderboard(activeQuizKey);
      await loadRecentTopics();
      onNotify?.(
        'success',
        'Skor Tercatat!',
        session.isDemo
          ? `Skor disimpan di leaderboard lokal (Mode Testing).`
          : `Skor Anda masuk ke leaderboard ${activeQuizTitle}.`
      );
    } catch (err: unknown) {
      onNotify?.(
        'error',
        'Gagal Menyimpan Skor',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setSavingScore(false);
    }
  };

  const handleDeleteLeaderboardEntry = async (entry: QuizLeaderboardEntry) => {
    try {
      if (entry.id.startsWith('demo_')) {
        deleteDemoQuizScore(entry.id);
      } else if (session.isDemo) {
        hideScoreLocallyForDemoAdmin(entry.id);
      } else {
        await deleteQuizScore(entry.id);
      }
      await loadLeaderboard(leaderboardKey);
      await loadRecentTopics();
      onNotify?.(
        'info',
        session.isDemo && !entry.id.startsWith('demo_') ? 'Disembunyikan (Mode Testing)' : 'Skor Dihapus',
        `Entri ${entry.playerName} diperbarui.`
      );
    } catch (err: unknown) {
      onNotify?.(
        'error',
        'Gagal Menghapus Skor',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  };

  const handleNextQuestion = async () => {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedOption(null);
      questionStartRef.current = Date.now();
    } else {
      playTone('finish', muted);
      setGameState('GAME_OVER');
      if (correctCount >= Math.ceil(questions.length * 0.6)) {
        confetti({ particleCount: 70, spread: 60, origin: { y: 0.7 } });
      }
      if (isAuthenticated) {
        await saveResultToLeaderboard(score, correctCount, questions.length, bestStreak, elapsedSec);
      }
    }
  };

  // Keyboard shortcuts 1-4 during play
  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (selectedOption === null && ['1', '2', '3', '4'].includes(e.key)) {
        handleSelectAnswer(Number(e.key) - 1);
      } else if (selectedOption !== null && e.key === 'Enter') {
        handleNextQuestion();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const currentQ = questions[currentIndex];
  const accuracyPct = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT / MAIN ARENA */}
      <div className="lg:col-span-7 space-y-5">
        {gameState === 'TITLE_MENU' && (
          <div className="rounded-2xl bg-slate-900/85 backdrop-blur-md border border-slate-800 p-6 space-y-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300 mb-1">
                  <Gamepad2 className="w-4 h-4" />
                  <span>Arena Kuis Trivia Anime</span>
                </div>
                <h2 className="font-['Outfit'] text-2xl sm:text-3xl font-extrabold text-white">
                  Uji Pengetahuan Animemu
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-1">
                  Mainkan kuis acak tentang seluruh anime populer atau pilih judul anime favoritmu untuk ditaklukkan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 hover:text-white cursor-pointer shrink-0"
                title={muted ? 'Nyalakan Suara' : 'Bisukan Suara'}
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>

            {quizError && (
              <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
                {quizError}
              </div>
            )}

            {/* Mode Selection */}
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-slate-300">
                1. Pilih Mode Kuis:
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setQuizMode('global')}
                  className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                    quizMode === 'global'
                      ? 'bg-indigo-600/20 border-indigo-400 shadow-lg shadow-indigo-600/15'
                      : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2 font-['Outfit'] font-bold text-sm text-white">
                    <Globe className="w-4 h-4 text-indigo-400" />
                    <span>Semua Anime (Global)</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Soal campuran dari berbagai anime populer lintas genre & era.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setQuizMode('anime')}
                  className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                    quizMode === 'anime'
                      ? 'bg-amber-500/15 border-amber-400 shadow-lg shadow-amber-500/10'
                      : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2 font-['Outfit'] font-bold text-sm text-white">
                    <Film className="w-4 h-4 text-amber-400" />
                    <span>Pilih Anime Spesifik</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Tantang dirimu dengan pertanyaan khusus tentang 1 anime pilihanmu.
                  </p>
                </button>
              </div>
            </div>

            {/* Anime Selector when mode === 'anime' */}
            {quizMode === 'anime' && (
              <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
                <label className="block text-xs font-semibold text-slate-300">
                  Pilih Judul Anime untuk Kuis:
                </label>

                {selectedAnime && (
                  <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35">
                    <div className="flex items-center gap-3 min-w-0">
                      {selectedAnime.image_url && (
                        <img
                          src={selectedAnime.image_url}
                          alt={selectedAnime.title}
                          referrerPolicy="no-referrer"
                          className="w-10 h-14 rounded-lg object-cover shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">{selectedAnime.title}</p>
                        <p className="text-[11px] text-amber-300">Topik kuis aktif</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedAnime(null)}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs text-slate-300 hover:text-white cursor-pointer"
                    >
                      Ganti
                    </button>
                  </div>
                )}

                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={animeQuery}
                    onChange={(e) => setAnimeQuery(e.target.value)}
                    placeholder="Cari anime (misal: Attack on Titan, Frieren, Naruto)..."
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                {/* Quick picks from user's collection */}
                {!animeQuery.trim() && collection.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] text-slate-400">Pilihan cepat dari koleksimu:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {collection.slice(0, 6).map((item) => (
                        <button
                          key={item.mal_id}
                          type="button"
                          onClick={() =>
                            setSelectedAnime({
                              mal_id: item.mal_id,
                              title: item.title,
                              image_url: item.image_url,
                              synopsis: item.synopsis,
                              genres: item.genres,
                            })
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs border transition-colors cursor-pointer truncate max-w-[180px] ${
                            selectedAnime?.mal_id === item.mal_id
                              ? 'bg-amber-600 border-amber-400 text-white font-semibold'
                              : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                          }`}
                        >
                          {item.title}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Search Results */}
                {animeQuery.trim() && (
                  <div className="rounded-xl bg-slate-900 border border-slate-800 divide-y divide-slate-800 max-h-52 overflow-y-auto">
                    {searchingAnime ? (
                      <p className="p-3 text-xs text-slate-400">Mencari anime...</p>
                    ) : animeResults.length > 0 ? (
                      animeResults.map((a) => (
                        <button
                          key={a.mal_id}
                          type="button"
                          onClick={() => {
                            setSelectedAnime({
                              mal_id: a.mal_id,
                              title: a.title,
                              image_url: a.images?.jpg?.image_url,
                              synopsis: a.synopsis || undefined,
                              genres: (a.genres || []).map((g) => g.name),
                            });
                            setAnimeQuery('');
                          }}
                          className="w-full p-2.5 flex items-center gap-3 hover:bg-slate-800 text-left cursor-pointer"
                        >
                          <img
                            src={a.images?.jpg?.small_image_url || a.images?.jpg?.image_url || ''}
                            alt={a.title}
                            referrerPolicy="no-referrer"
                            className="w-8 h-11 rounded object-cover shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-white truncate">{a.title}</p>
                            {a.year && <p className="text-[10px] text-slate-400">{a.year}</p>}
                          </div>
                        </button>
                      ))
                    ) : (
                      <p className="p-3 text-xs text-slate-500">Anime tidak ditemukan.</p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Question Count */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-300">Jumlah Soal:</span>
                <div className="flex items-center gap-1 p-1 bg-slate-950 rounded-lg border border-slate-800">
                  {([5, 10] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setQuestionCount(cnt)}
                      className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                        questionCount === cnt
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {cnt} Soal
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={startQuiz}
                className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition-transform hover:scale-102 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>Mulai Kuis</span>
              </button>
            </div>
          </div>
        )}

        {gameState === 'LOADING_QUIZ' && (
          <div className="rounded-2xl bg-slate-900/85 backdrop-blur-md border border-slate-800 p-10 text-center space-y-4">
            <div className="w-12 h-12 border-4 border-indigo-500/30 border-t-indigo-400 rounded-full animate-spin mx-auto" />
            <div>
              <h3 className="font-['Outfit'] text-lg font-bold text-white">
                Menyiapkan Soal Kuis...
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Meracik {questionCount} pertanyaan untuk {activeQuizTitle}
              </p>
            </div>
          </div>
        )}

        {gameState === 'PLAYING' && currentQ && (
          <div className="rounded-2xl bg-slate-900/90 backdrop-blur-md border border-slate-800 p-5 sm:p-6 space-y-5 shadow-xl">
            {/* Game HUD */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800 tabular-nums">
              <div className="flex items-center gap-3 text-xs font-semibold">
                <span className="text-indigo-300">
                  Soal {currentIndex + 1} / {questions.length}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-slate-300">{currentQ.difficulty}</span>
              </div>

              <div className="flex items-center gap-4 text-xs font-bold">
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                  Streak {streak}x
                </span>
                <span className="inline-flex items-center gap-1 text-slate-300">
                  <Timer className="w-3.5 h-3.5 text-sky-400" />
                  {elapsedSec}d
                </span>
                <span className="text-emerald-300">Skor: {score}</span>
                <button
                  type="button"
                  onClick={() => setGameState('TITLE_MENU')}
                  className="text-slate-400 hover:text-white font-medium cursor-pointer"
                >
                  Keluar
                </button>
              </div>
            </div>

            {/* Progress bar */}
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-500 transition-all duration-200"
                style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
              />
            </div>

            {/* Question Source Note (transparent fallback indicator) */}
            {quizSourceNote && (
              <div className="p-2.5 rounded-xl bg-sky-950/50 border border-sky-500/30 text-[11px] text-sky-200 flex items-center gap-2">
                <Info className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>{quizSourceNote}</span>
              </div>
            )}

            {/* Question */}
            <h3 className="font-['Outfit'] text-lg sm:text-xl font-bold text-white leading-snug">
              {currentQ.question}
            </h3>

            {/* Options */}
            <div className="space-y-2.5">
              {currentQ.options.map((opt, idx) => {
                const isSelected = selectedOption === idx;
                const isCorrectOpt = idx === currentQ.correctIndex;
                const revealed = selectedOption !== null;

                let btnStyle =
                  'bg-slate-950/80 border-slate-800 text-slate-200 hover:border-indigo-500/60 hover:bg-slate-800/80';
                if (revealed) {
                  if (isCorrectOpt) {
                    btnStyle = 'bg-emerald-600/25 border-emerald-400 text-emerald-100 font-semibold';
                  } else if (isSelected && !isCorrectOpt) {
                    btnStyle = 'bg-rose-600/25 border-rose-400 text-rose-100';
                  } else {
                    btnStyle = 'bg-slate-950/40 border-slate-800/50 text-slate-500';
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={revealed}
                    onClick={() => handleSelectAnswer(idx)}
                    className={`w-full p-3.5 sm:p-4 rounded-xl border text-left text-sm flex items-center justify-between gap-3 transition-all cursor-pointer disabled:cursor-default ${btnStyle}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-slate-800/90 border border-slate-700 flex items-center justify-center text-xs font-bold shrink-0">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span className="leading-snug">{opt}</span>
                    </div>
                    {revealed && isCorrectOpt && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    )}
                    {revealed && isSelected && !isCorrectOpt && (
                      <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Explanation + Next Button */}
            {selectedOption !== null && (
              <div className="pt-3 border-t border-slate-800 space-y-3">
                <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs sm:text-sm text-slate-300 leading-relaxed">
                  <span className="font-bold text-white block mb-0.5">
                    {selectedOption === currentQ.correctIndex ? 'Jawaban Benar!' : 'Kurang Tepat'}
                  </span>
                  {currentQ.explanation}
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer shadow-lg shadow-indigo-600/25"
                  >
                    <span>
                      {currentIndex + 1 < questions.length ? 'Soal Berikutnya' : 'Lihat Hasil & Leaderboard'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {gameState === 'GAME_OVER' && (
          <div className="rounded-2xl bg-slate-900/90 backdrop-blur-md border border-slate-800 p-6 space-y-6 shadow-xl">
            <div className="text-center space-y-2">
              <Trophy className="w-12 h-12 text-amber-400 mx-auto" />
              <h2 className="font-['Outfit'] text-2xl sm:text-3xl font-extrabold text-white">
                Kuis Selesai!
              </h2>
              <p className="text-xs sm:text-sm text-slate-300">
                Topik: <span className="font-semibold text-white">{activeQuizTitle}</span>
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center tabular-nums">
              <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
                <p className="text-xs text-slate-400">Skor Akhir</p>
                <p className="text-xl font-extrabold text-emerald-300 mt-0.5">{score}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
                <p className="text-xs text-slate-400">Akurasi</p>
                <p className="text-xl font-extrabold text-indigo-300 mt-0.5">
                  {accuracyPct}% ({correctCount}/{questions.length})
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
                <p className="text-xs text-slate-400">Best Streak</p>
                <p className="text-xl font-extrabold text-amber-300 mt-0.5">{bestStreak}x</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
                <p className="text-xs text-slate-400">Waktu</p>
                <p className="text-xl font-extrabold text-sky-300 mt-0.5">{elapsedSec}d</p>
              </div>
            </div>

            {!isAuthenticated && !scoreSaved && (
              <div className="p-4 rounded-xl bg-indigo-950/40 border border-indigo-500/35 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-200">
                  Masuk untuk menyimpan skor Anda ke papan peringkat kuis ini (bisa pakai login otomatis testing).
                </p>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Masuk & Simpan Skor</span>
                </button>
              </div>
            )}

            {isAuthenticated && !scoreSaved && (
              <div className="flex justify-center">
                <button
                  type="button"
                  disabled={savingScore}
                  onClick={() =>
                    saveResultToLeaderboard(score, correctCount, questions.length, bestStreak, elapsedSec)
                  }
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                >
                  {savingScore ? 'Menyimpan...' : 'Simpan Skor ke Leaderboard'}
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={startQuiz}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Main Lagi</span>
              </button>
              <button
                type="button"
                onClick={() => setGameState('TITLE_MENU')}
                className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                Pilih Topik Lain
              </button>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT: PER-QUIZ LEADERBOARD PANEL */}
      <div className="lg:col-span-5 rounded-2xl bg-slate-900/85 backdrop-blur-md border border-slate-800 p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
              <Trophy className="w-4 h-4" />
              <span>Leaderboard Kuis</span>
            </div>
            <h3 className="font-['Outfit'] text-lg font-bold text-white truncate max-w-[260px]">
              {leaderboardTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => loadLeaderboard(leaderboardKey)}
            className="text-xs text-indigo-300 hover:text-indigo-200 font-semibold cursor-pointer"
          >
            Segarkan
          </button>
        </div>

        {/* Switch between active quiz leaderboards */}
        {recentTopics.length > 0 && (
          <div className="space-y-1.5">
            <label className="block text-[11px] font-medium text-slate-400">
              Lihat Papan Skor Kuis Lain:
            </label>
            <select
              value={leaderboardKey}
              onChange={(e) => {
                const key = e.target.value;
                setLeaderboardKey(key);
                const found = recentTopics.find((t) => t.quizKey === key);
                setLeaderboardTitle(
                  found?.quizTitle || (key === 'global' ? 'Semua Anime (Global)' : key)
                );
              }}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              {!recentTopics.some((t) => t.quizKey === leaderboardKey) && (
                <option value={leaderboardKey}>{leaderboardTitle}</option>
              )}
              {recentTopics.map((topic) => (
                <option key={topic.quizKey} value={topic.quizKey}>
                  {topic.quizTitle} ({topic.attempts} percobaan)
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Leaderboard Table */}
        {loadingLeaderboard ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-12 rounded-xl bg-slate-800/60 animate-pulse" />
            ))}
          </div>
        ) : leaderboard.length === 0 ? (
          <div className="text-center py-8 px-4 rounded-xl bg-slate-950/60 border border-slate-800">
            <Medal className="w-9 h-9 text-slate-500 mx-auto mb-2" />
            <p className="text-xs font-semibold text-white">Belum ada skor untuk kuis ini</p>
            <p className="text-[11px] text-slate-400 mt-1">
              Selesaikan kuis ini dan jadilah peringkat #1 di papan skor!
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80 max-h-[420px] overflow-y-auto pr-1">
            {leaderboard.map((entry, idx) => {
              const isMe = Boolean(session.uid && session.uid === entry.userId);
              const canDelete = isAdmin || (isMe && entry.id.startsWith('demo_'));
              return (
                <div
                  key={entry.id}
                  className={`py-2.5 px-2 flex items-center justify-between gap-2.5 rounded-lg ${
                    isMe ? 'bg-indigo-600/15' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-6 text-center text-xs font-extrabold tabular-nums shrink-0 ${
                        idx === 0
                          ? 'text-amber-400'
                          : idx === 1
                          ? 'text-slate-300'
                          : idx === 2
                          ? 'text-orange-400'
                          : 'text-slate-500'
                      }`}
                    >
                      #{idx + 1}
                    </span>

                    {entry.playerPhoto ? (
                      <img
                        src={entry.playerPhoto}
                        alt={entry.playerName}
                        referrerPolicy="no-referrer"
                        className="w-7 h-7 rounded-full object-cover border border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 shrink-0">
                        <UserIcon className="w-3.5 h-3.5" />
                      </div>
                    )}

                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {entry.playerName} {isMe ? '(Anda)' : ''}
                      </p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {entry.accuracy}% · {entry.durationSec}d
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <div className="text-right">
                      <p className="text-sm font-extrabold text-emerald-300">{entry.score}</p>
                      <p className="text-[10px] text-slate-500">poin</p>
                    </div>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDeleteLeaderboardEntry(entry)}
                        className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                        title="Hapus Skor"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

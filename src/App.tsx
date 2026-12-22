import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Navbar } from './components/Navbar';
import { SeasonalBackdrop } from './components/SeasonalBackdrop';
import { SearchExplore } from './components/SearchExplore';
import { CollectionManager } from './components/CollectionManager';
import { TierListSection } from './components/TierListSection';
import { QuizArena } from './components/QuizArena';
import { AdminPanel } from './components/AdminPanel';
import { AuthPage } from './components/AuthPage';
import { AnimeDetailModal } from './components/AnimeDetailModal';
import { StatsBackupModal } from './components/StatsBackupModal';
import { ToastContainer, ToastMessage } from './components/Toast';
import {
  AppSession,
  CollectionItem,
  JikanAnime,
  WatchStatus,
  TierRank,
  ActiveTab,
  SeasonPreference,
} from './types';
import {
  getSavedCollection,
  saveCollectionToStorage,
} from './utils/storage';
import {
  getSavedSeasonPreference,
  saveSeasonPreference,
  resolveSeasonTheme,
  SEASON_CONFIGS,
} from './utils/seasonTheme';
import {
  subscribeAuth,
  signInWithGoogle,
  signInWithEmail,
  registerWithEmail,
  signOutUser,
} from './services/firebase';
import {
  getSavedLocalAccountSession,
  saveLocalAccountSession,
  registerLocalAccount,
  loginLocalAccount,
} from './services/localAuth';
import {
  ADMIN_EMAIL,
  GUEST_SESSION,
  createDemoSession,
  getSavedDemoSession,
  saveDemoSession,
} from './services/demoStore';
import { Film, AlertTriangle } from 'lucide-react';

function AppErrorBoundary({ children }: { children: React.ReactNode }) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      if (event.error instanceof Error) {
        setErrorMessage(event.error.message);
      }
    };
    const handleRejection = (event: PromiseRejectionEvent) => {
      if (event.reason instanceof Error && event.reason.message.includes('"operationType"')) {
        setErrorMessage(event.reason.message);
      }
    };
    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);
    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  if (errorMessage) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-slate-900 border border-rose-500/40 p-6 text-center space-y-3">
          <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto" />
          <h2 className="font-['Outfit'] text-lg font-bold text-white">
            Terjadi Kesalahan Aplikasi
          </h2>
          <p className="text-xs text-slate-300 break-words">
            {errorMessage}
          </p>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/email-already-in-use') {
    return 'Email ini sudah terdaftar. Silakan masuk menggunakan akun tersebut.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
    return 'Email atau password yang Anda masukkan salah.';
  }
  if (code === 'auth/user-not-found') {
    return 'Email belum terdaftar. Silakan daftar akun terlebih dahulu.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Terlalu banyak percobaan login. Silakan tunggu sebentar lalu coba lagi.';
  }
  if (code === 'auth/weak-password') {
    return 'Password belum memenuhi kriteria keamanan.';
  }
  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
    return `Domain "${host}" belum diizinkan di Firebase Console. Tambahkan "${host}" di Authentication → Settings → Authorized domains pada project Firebase kamu, lalu coba lagi.`;
  }
  if (code === 'auth/popup-blocked') {
    return 'Popup login Google diblokir oleh browser. Izinkan popup untuk situs ini lalu coba lagi.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Login Google dibatalkan sebelum selesai.';
  }
  return err instanceof Error ? err.message : 'Terjadi kesalahan autentikasi.';
}

function isProviderDisabledError(err: unknown): boolean {
  const code = (err as { code?: string })?.code || '';
  return (
    code === 'auth/operation-not-allowed' ||
    code === 'auth/configuration-not-found' ||
    code === 'auth/admin-restricted-operation'
  );
}

interface FirebaseUserSnapshot {
  uid: string;
  displayName: string;
  email: string | null;
  emailVerified: boolean;
  photoURL: string;
}

function toFirebaseSnapshot(
  user: {
    uid: string;
    displayName: string | null;
    email: string | null;
    emailVerified: boolean;
    photoURL: string | null;
  } | null,
  fallbackDisplayName?: string
): FirebaseUserSnapshot | null {
  if (!user) return null;
  return {
    uid: user.uid,
    displayName: (user.displayName || fallbackDisplayName || '').trim(),
    email: user.email,
    emailVerified: user.emailVerified,
    photoURL: user.photoURL || '',
  };
}

export default function App() {
  const [collection, setCollection] = useState<CollectionItem[]>([]);
  const [activeTab, setActiveTab] = useState<ActiveTab>('search');
  const [selectedAnimeDetails, setSelectedAnimeDetails] = useState<
    JikanAnime | CollectionItem | null
  >(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Seasonal background state
  const [seasonPref, setSeasonPref] = useState<SeasonPreference>(() =>
    getSavedSeasonPreference()
  );
  const activeSeason = resolveSeasonTheme(seasonPref);
  const seasonConfig = SEASON_CONFIGS[activeSeason];

  // Unified Auth State (Firebase Auth + Email/Password + Quick Demo + Guest)
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUserSnapshot | null>(null);
  const [demoSession, setDemoSession] = useState<AppSession | null>(() =>
    getSavedDemoSession()
  );
  const [localAccountSession, setLocalAccountSession] = useState<AppSession | null>(() =>
    getSavedLocalAccountSession()
  );
  const [authView, setAuthView] = useState<'login' | 'register' | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const session: AppSession = useMemo(() => {
    if (localAccountSession) {
      return localAccountSession;
    }
    if (demoSession && demoSession.isDemo) {
      return demoSession;
    }
    if (firebaseUser) {
      const isAdmin =
        firebaseUser.emailVerified &&
        firebaseUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
      return {
        role: isAdmin ? 'admin' : 'user',
        isDemo: false,
        uid: firebaseUser.uid,
        displayName: firebaseUser.displayName || (isAdmin ? 'Admin' : 'Anime Fan'),
        email: firebaseUser.email,
        photoURL: firebaseUser.photoURL || '',
      };
    }
    return GUEST_SESSION;
  }, [firebaseUser, demoSession, localAccountSession]);

  useEffect(() => {
    const loaded = getSavedCollection();
    setCollection(loaded);
  }, []);

  useEffect(() => {
    const unsub = subscribeAuth((u) => {
      setFirebaseUser((prev) => {
        if (!u) return null;
        // Preserve a just-registered displayName if onAuthStateChanged fires with null mid-update
        const keepName =
          prev && prev.uid === u.uid && !u.displayName ? prev.displayName : undefined;
        return toFirebaseSnapshot(u, keepName);
      });
    });
    return () => unsub();
  }, []);

  // Redirect away from admin tab if role drops from admin
  useEffect(() => {
    if (activeTab === 'admin' && session.role !== 'admin') {
      setActiveTab('search');
    }
  }, [activeTab, session.role]);

  const addToast = (
    type: 'success' | 'error' | 'info',
    title: string,
    message?: string
  ) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const handleChangeSeasonPref = (pref: SeasonPreference) => {
    setSeasonPref(pref);
    saveSeasonPreference(pref);
    const resolved = resolveSeasonTheme(pref);
    addToast(
      'info',
      'Tema Musim Diperbarui',
      pref === 'auto'
        ? `Mengikuti musim kalender saat ini (${SEASON_CONFIGS[resolved].label}).`
        : `Menampilkan suasana ${SEASON_CONFIGS[resolved].label}.`
    );
  };

  const clearNonFirebaseSessions = () => {
    setDemoSession(null);
    saveDemoSession(null);
    setLocalAccountSession(null);
    saveLocalAccountSession(null);
  };

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    try {
      const signedUser = await signInWithGoogle();
      setFirebaseUser(toFirebaseSnapshot(signedUser));
      clearNonFirebaseSessions();
      const isAdmin =
        signedUser.emailVerified &&
        signedUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
      setAuthView(null);
      addToast(
        'success',
        'Berhasil Masuk',
        `Selamat datang, ${signedUser.displayName || 'Anime Fan'} (${isAdmin ? 'Admin' : 'User'})!`
      );
    } catch (err: unknown) {
      throw new Error(mapFirebaseAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailLogin = async (email: string, password: string) => {
    setSigningIn(true);
    try {
      try {
        const signedUser = await signInWithEmail(email, password);
        setFirebaseUser(toFirebaseSnapshot(signedUser));
        clearNonFirebaseSessions();
        setAuthView(null);
        addToast(
          'success',
          'Berhasil Masuk',
          `Selamat datang kembali, ${signedUser.displayName || email}!`
        );
      } catch (err: unknown) {
        if (isProviderDisabledError(err)) {
          const localSession = await loginLocalAccount({ email, password });
          setDemoSession(null);
          saveDemoSession(null);
          setLocalAccountSession(localSession);
          setAuthView(null);
          addToast(
            'success',
            'Berhasil Masuk',
            `Selamat datang kembali, ${localSession.displayName}!`
          );
          return;
        }
        throw new Error(mapFirebaseAuthError(err));
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailRegister = async (name: string, email: string, password: string) => {
    setSigningIn(true);
    try {
      try {
        const createdUser = await registerWithEmail(name, email, password);
        setFirebaseUser(toFirebaseSnapshot(createdUser, name.trim().slice(0, 80)));
        clearNonFirebaseSessions();
        setAuthView(null);
        addToast(
          'success',
          'Akun Berhasil Dibuat',
          `Selamat datang di AnimeVault, ${name.trim().slice(0, 80)}!`
        );
      } catch (err: unknown) {
        if (isProviderDisabledError(err)) {
          const localSession = await registerLocalAccount({ name, email, password });
          setDemoSession(null);
          saveDemoSession(null);
          setLocalAccountSession(localSession);
          setAuthView(null);
          addToast(
            'success',
            'Akun Berhasil Dibuat',
            `Selamat datang di AnimeVault, ${localSession.displayName}!`
          );
          return;
        }
        throw new Error(mapFirebaseAuthError(err));
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleDemoLogin = (role: 'user' | 'admin') => {
    setLocalAccountSession(null);
    saveLocalAccountSession(null);
    const created = createDemoSession(role);
    setDemoSession(created);
    saveDemoSession(created);
    setAuthView(null);
    addToast(
      'success',
      `Mode Demo: ${role === 'admin' ? 'Admin' : 'User'}`,
      role === 'admin'
        ? 'Berhasil masuk. Menu Panel Admin sekarang aktif.'
        : 'Berhasil masuk sebagai User Demo.'
    );
  };

  const handleContinueAsGuest = async () => {
    clearNonFirebaseSessions();
    if (firebaseUser) {
      await signOutUser().catch(() => {});
    }
    setAuthView(null);
    addToast('info', 'Mode Guest Aktif', 'Anda menjelajah sebagai Guest.');
  };

  const handleSignOut = async () => {
    try {
      clearNonFirebaseSessions();
      if (firebaseUser) {
        await signOutUser();
      }
      if (activeTab === 'admin') setActiveTab('search');
      addToast('info', 'Berhasil Keluar', 'Anda kembali ke mode Guest.');
    } catch (err: unknown) {
      addToast(
        'error',
        'Gagal Keluar',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  };

  const updateCollectionState = (newItems: CollectionItem[]) => {
    setCollection(newItems);
    saveCollectionToStorage(newItems);
  };

  const handleAddToCollection = (
    anime: JikanAnime | CollectionItem,
    status: WatchStatus,
    tier: TierRank = 'none',
    userRating?: number,
    userNotes?: string,
    episodesWatched?: number
  ) => {
    const existingIndex = collection.findIndex((i) => i.mal_id === anime.mal_id);
    const genres: string[] = (anime as JikanAnime | CollectionItem).genres
      ? typeof (anime as any).genres[0] === 'string'
        ? (anime as CollectionItem).genres
        : ((anime as JikanAnime).genres || []).map((g) => g.name)
      : [];

    const studios: string[] = (anime as JikanAnime | CollectionItem).studios
      ? typeof (anime as any).studios[0] === 'string'
        ? (anime as CollectionItem).studios || []
        : ((anime as JikanAnime).studios || []).map((s) => s.name)
      : [];

    const imageUrl =
      (anime as CollectionItem).image_url ||
      (anime as JikanAnime).images?.jpg?.large_image_url ||
      (anime as JikanAnime).images?.jpg?.image_url ||
      '';

    const trailerEmbedUrl =
      (anime as CollectionItem).trailer_embed_url ||
      (anime as JikanAnime).trailer?.embed_url ||
      null;

    const totalEps =
      (anime as JikanAnime).episodes ?? (anime as CollectionItem).total_episodes ?? null;

    const newItem: CollectionItem = {
      mal_id: anime.mal_id,
      title: anime.title,
      title_english: (anime as JikanAnime).title_english,
      image_url: imageUrl,
      score: anime.score,
      user_rating: userRating,
      user_notes: userNotes,
      status,
      tier,
      episodes_watched:
        episodesWatched ?? (status === 'watched' && totalEps ? totalEps : 0),
      total_episodes: totalEps,
      genres,
      studios,
      synopsis: anime.synopsis || '',
      year: anime.year,
      season: anime.season,
      type: anime.type || 'TV',
      url: anime.url || `https://myanimelist.net/anime/${anime.mal_id}`,
      trailer_embed_url: trailerEmbedUrl,
      added_at: existingIndex >= 0 ? collection[existingIndex].added_at : Date.now(),
      updated_at: Date.now(),
    };

    let updatedList: CollectionItem[];
    if (existingIndex >= 0) {
      updatedList = [...collection];
      updatedList[existingIndex] = newItem;
      addToast(
        'success',
        'Koleksi Diperbarui',
        `Status & review "${anime.title}" berhasil disimpan.`
      );
    } else {
      updatedList = [newItem, ...collection];
      const statusLabel =
        status === 'watched'
          ? 'Sudah Ditonton'
          : status === 'watching'
          ? 'Sedang Ditonton'
          : 'Wishlist';
      addToast(
        'success',
        'Berhasil Ditambahkan',
        `"${anime.title}" dimasukkan ke daftar ${statusLabel}.`
      );
    }

    updateCollectionState(updatedList);
  };

  const handleUpdateItem = (mal_id: number, updates: Partial<CollectionItem>) => {
    const updatedList = collection.map((item) => {
      if (item.mal_id === mal_id) {
        return { ...item, ...updates, updated_at: Date.now() };
      }
      return item;
    });
    updateCollectionState(updatedList);
  };

  const handleRemoveItem = (mal_id: number) => {
    const target = collection.find((i) => i.mal_id === mal_id);
    const updatedList = collection.filter((i) => i.mal_id !== mal_id);
    updateCollectionState(updatedList);
    addToast(
      'info',
      'Dihapus dari Koleksi',
      target ? `"${target.title}" telah dihapus.` : undefined
    );
  };

  const handleUpdateTier = (mal_id: number, tier: TierRank) => {
    handleUpdateItem(mal_id, { tier });
    const target = collection.find((i) => i.mal_id === mal_id);
    if (tier !== 'none') {
      addToast(
        'success',
        `Tier ${tier} Ditetapkan`,
        target ? `"${target.title}" dimasukkan ke Tier ${tier}` : undefined
      );
    } else {
      addToast(
        'info',
        'Tier Dihapus',
        target ? `"${target.title}" dikembalikan ke unranked` : undefined
      );
    }
  };

  const handleImportCollection = (importedItems: CollectionItem[]) => {
    updateCollectionState(importedItems);
    addToast(
      'success',
      'Impor Sukses',
      `${importedItems.length} anime berhasil dipulihkan ke koleksi Anda.`
    );
  };

  const collectionCount = {
    total: collection.length,
    watched: collection.filter((i) => i.status === 'watched').length,
    watching: collection.filter((i) => i.status === 'watching').length,
    planToWatch: collection.filter((i) => i.status === 'plan_to_watch').length,
  };

  if (authView) {
    return (
      <AppErrorBoundary>
        <AuthPage
          initialMode={authView}
          activeSeason={activeSeason}
          session={session}
          loading={signingIn}
          onBack={() => setAuthView(null)}
          onEmailLogin={handleEmailLogin}
          onEmailRegister={handleEmailRegister}
          onGoogleLogin={handleGoogleSignIn}
          onDemoLogin={handleDemoLogin}
          onContinueAsGuest={handleContinueAsGuest}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </AppErrorBoundary>
    );
  }

  return (
    <AppErrorBoundary>
      <div className="relative min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-indigo-500 selection:text-white pb-20 md:pb-8">
        {/* Seasonal Character & Scenery Backdrop */}
        <SeasonalBackdrop season={activeSeason} />

        {/* Foreground App Shell */}
        <div className="relative z-10 flex flex-col min-h-screen">
          <Navbar
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            collectionCount={collectionCount}
            seasonPref={seasonPref}
            activeSeason={activeSeason}
            onChangeSeasonPref={handleChangeSeasonPref}
            session={session}
            onOpenAuth={() => setAuthView('login')}
            onSignOut={handleSignOut}
          />

          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
            {activeTab === 'search' && (
              <SearchExplore
                collection={collection}
                onAddToCollection={handleAddToCollection}
                onRemoveFromCollection={handleRemoveItem}
                onOpenDetails={(anime) => setSelectedAnimeDetails(anime)}
                searchQueryInputRef={searchInputRef}
              />
            )}

            {activeTab === 'collection' && (
              <CollectionManager
                collection={collection}
                onUpdateItem={handleUpdateItem}
                onRemoveItem={handleRemoveItem}
                onOpenDetails={(anime) => setSelectedAnimeDetails(anime)}
                onNavigateToSearch={() => setActiveTab('search')}
              />
            )}

            {activeTab === 'tierlist' && (
              <TierListSection
                collection={collection}
                onUpdateTier={handleUpdateTier}
                onOpenDetails={(anime) => setSelectedAnimeDetails(anime)}
                onNavigateToSearch={() => setActiveTab('search')}
              />
            )}

            {activeTab === 'quiz' && (
              <QuizArena
                session={session}
                onOpenAuth={() => setAuthView('login')}
                collection={collection}
                onNotify={addToast}
              />
            )}

            {activeTab === 'admin' && (
              <AdminPanel session={session} onNotify={addToast} />
            )}

            {activeTab === 'stats' && (
              <div className="space-y-6">
                <StatsBackupModal
                  collection={collection}
                  onImportCollection={handleImportCollection}
                  onClose={() => setActiveTab('collection')}
                />
              </div>
            )}
          </main>

          <footer className="mt-auto border-t border-slate-800/80 bg-slate-950/75 backdrop-blur-sm py-5 px-4 text-center text-xs text-slate-400">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Film className="w-4 h-4 text-indigo-400" />
                <span className="font-semibold text-slate-200">AnimeVault</span>
                <span aria-hidden="true">·</span>
                <span>{seasonConfig.label} ({seasonConfig.japaneseLabel})</span>
              </div>
              <div className="flex items-center gap-3 text-slate-400">
                <span>MyAnimeList · AniList · Kitsu</span>
                <span aria-hidden="true">·</span>
                <span>Koleksi Pribadi & Leaderboard Kuis</span>
              </div>
            </div>
          </footer>

          {selectedAnimeDetails && (
            <AnimeDetailModal
              anime={selectedAnimeDetails}
              collectionItem={collection.find(
                (i) => i.mal_id === selectedAnimeDetails.mal_id
              )}
              onClose={() => setSelectedAnimeDetails(null)}
              onSaveToCollection={handleAddToCollection}
              onRemoveFromCollection={handleRemoveItem}
            />
          )}

          <ToastContainer toasts={toasts} onDismiss={dismissToast} />
        </div>
      </div>
    </AppErrorBoundary>
  );
}

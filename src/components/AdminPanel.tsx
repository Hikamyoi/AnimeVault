import React, { useEffect, useState } from 'react';
import { AppSession, JikanAnime, QuizLeaderboardEntry } from '../types';
import {
  fetchAllQuizScores,
  deleteQuizScore,
} from '../services/firebase';
import {
  getDemoQuizScores,
  deleteDemoQuizScore,
  getHiddenScoreIds,
  hideScoreLocallyForDemoAdmin,
} from '../services/demoStore';
import {
  getCuratedAnime,
  addCuratedAnime,
  removeCuratedAnime,
  getBlockedAnimeList,
  blockAnime,
  unblockAnime,
  BlockedAnimeEntry,
} from '../services/catalogStore';
import { searchAnime, SAFE_ANIME_GENRES } from '../services/jikanApi';
import {
  Shield,
  Trophy,
  Trash2,
  RefreshCw,
  AlertCircle,
  Sparkles,
  Ban,
  Search,
  Plus,
  Info,
  Check,
  X,
} from 'lucide-react';

interface AdminPanelProps {
  session: AppSession;
  onNotify?: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

type AdminTab = 'curated' | 'blocked' | 'scores';

function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ session, onNotify }) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('curated');

  // Quiz moderation state
  const [liveScores, setLiveScores] = useState<QuizLeaderboardEntry[]>([]);
  const [demoScores, setDemoScores] = useState<QuizLeaderboardEntry[]>([]);
  const [hiddenScoreIds, setHiddenScoreIds] = useState<string[]>([]);
  const [loadingScores, setLoadingScores] = useState(true);

  // Catalog curation & blocklist state
  const [curatedList, setCuratedList] = useState<JikanAnime[]>([]);
  const [blockedList, setBlockedList] = useState<BlockedAnimeEntry[]>([]);

  // Live API search for Curated tab
  const [curatedSearchQuery, setCuratedSearchQuery] = useState('');
  const [curatedSearchResults, setCuratedSearchResults] = useState<JikanAnime[]>([]);
  const [searchingCurated, setSearchingCurated] = useState(false);

  // Manual upcoming anime form
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualYear, setManualYear] = useState(String(new Date().getFullYear() + 1));
  const [manualSeason, setManualSeason] = useState<'winter' | 'spring' | 'summer' | 'fall'>('winter');
  const [manualGenre, setManualGenre] = useState('Action');
  const [manualPoster, setManualPoster] = useState('');
  const [manualSynopsis, setManualSynopsis] = useState('');

  // Live API search & manual form for Blocked tab
  const [blockSearchQuery, setBlockSearchQuery] = useState('');
  const [blockSearchResults, setBlockSearchResults] = useState<JikanAnime[]>([]);
  const [searchingBlock, setSearchingBlock] = useState(false);
  const [manualBlockId, setManualBlockId] = useState('');
  const [manualBlockTitle, setManualBlockTitle] = useState('');

  const refreshLocal = () => {
    setDemoScores(getDemoQuizScores());
    setHiddenScoreIds(getHiddenScoreIds());
    setCuratedList(getCuratedAnime());
    setBlockedList(getBlockedAnimeList());
  };

  const refreshScores = async () => {
    setLoadingScores(true);
    try {
      const scores = await fetchAllQuizScores();
      setLiveScores(scores);
    } catch {
      setLiveScores([]);
    } finally {
      setLoadingScores(false);
    }
  };

  useEffect(() => {
    refreshLocal();
    refreshScores();
  }, []);

  if (session.role !== 'admin') {
    return (
      <div className="rounded-2xl bg-slate-900/85 border border-rose-500/30 p-8 text-center space-y-2">
        <Shield className="w-10 h-10 text-rose-400 mx-auto" />
        <h2 className="font-['Outfit'] text-lg font-bold text-white">Akses Dibatasi</h2>
        <p className="text-xs text-slate-400">
          Halaman ini hanya tersedia untuk akun Admin.
        </p>
      </div>
    );
  }

  const hiddenScoreSet = new Set(session.isDemo ? hiddenScoreIds : []);
  const allScores = [...demoScores, ...liveScores]
    .filter((s) => !hiddenScoreSet.has(s.id))
    .sort((a, b) => b.createdAtMs - a.createdAtMs);

  const uniqueTopics = new Set(allScores.map((s) => s.quizKey)).size;
  const curatedIdSet = new Set(curatedList.map((a) => a.mal_id));
  const blockedIdSet = new Set(blockedList.map((b) => b.mal_id));

  const handleModerateScore = async (entry: QuizLeaderboardEntry) => {
    const isDemoItem = entry.id.startsWith('demo_');
    try {
      if (isDemoItem) {
        deleteDemoQuizScore(entry.id);
        refreshLocal();
        onNotify?.('info', 'Skor Demo Dihapus', `Entri skor ${entry.playerName} dihapus dari sandbox testing.`);
      } else if (session.isDemo) {
        hideScoreLocallyForDemoAdmin(entry.id);
        refreshLocal();
        onNotify?.(
          'info',
          'Disembunyikan (Mode Testing)',
          `Skor ${entry.playerName} disembunyikan di pratinjau lokal. Login Google Admin untuk menghapus permanen.`
        );
      } else {
        await deleteQuizScore(entry.id);
        await refreshScores();
        onNotify?.('success', 'Skor Dihapus Permanen', `Entri skor ${entry.playerName} berhasil dihapus.`);
      }
    } catch (err: unknown) {
      onNotify?.(
        'error',
        'Gagal Menghapus Skor',
        err instanceof Error ? err.message : 'Pastikan akun Google Admin sudah terverifikasi.'
      );
    }
  };

  const handleCuratedSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = curatedSearchQuery.trim();
    if (!trimmed) return;
    setSearchingCurated(true);
    try {
      const res = await searchAnime(trimmed, 1, 8);
      setCuratedSearchResults(res.data);
    } catch {
      onNotify?.('error', 'Gagal Mencari Anime', 'Periksa koneksi dan coba lagi.');
    } finally {
      setSearchingCurated(false);
    }
  };

  const handleAddCurated = (anime: JikanAnime) => {
    const next = addCuratedAnime(anime);
    setCuratedList(next);
    onNotify?.('success', 'Ditambahkan ke Pilihan', `"${anime.title}" tampil di bagian Pilihan Admin di Cari Anime.`);
  };

  const handleRemoveCurated = (anime: JikanAnime) => {
    const next = removeCuratedAnime(anime.mal_id);
    setCuratedList(next);
    onNotify?.('info', 'Dihapus dari Pilihan', `"${anime.title}" dihapus dari sorotan.`);
  };

  const handleAddManualAnime = (e: React.FormEvent) => {
    e.preventDefault();
    const title = manualTitle.trim();
    if (!title) {
      onNotify?.('error', 'Judul Wajib Diisi', 'Masukkan judul anime yang ingin ditambahkan.');
      return;
    }
    if (!isValidHttpUrl(manualPoster)) {
      onNotify?.('error', 'URL Poster Tidak Valid', 'Gunakan tautan gambar yang diawali https:// atau http://.');
      return;
    }

    const parsedYear = Number(manualYear) || new Date().getFullYear() + 1;
    const posterUrl = manualPoster.trim();
    const id = Date.now();

    const newAnime: JikanAnime = {
      mal_id: id,
      url: '',
      images: {
        jpg: {
          image_url: posterUrl,
          small_image_url: posterUrl,
          large_image_url: posterUrl,
        },
      },
      title,
      title_english: title,
      type: 'TV',
      status: 'Not yet aired',
      airing: false,
      score: null,
      synopsis:
        manualSynopsis.trim() ||
        'Anime pilihan admin yang dijadwalkan tayang mendatang.',
      season: manualSeason,
      year: parsedYear,
      genres: [{ mal_id: 0, type: 'anime', name: manualGenre }],
      studios: [],
    };

    const next = addCuratedAnime(newAnime);
    setCuratedList(next);
    setManualTitle('');
    setManualPoster('');
    setManualSynopsis('');
    setShowManualForm(false);
    onNotify?.('success', 'Anime Mendatang Ditambahkan', `"${title}" kini muncul di Pilihan Admin.`);
  };

  const handleBlockSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = blockSearchQuery.trim();
    if (!trimmed) return;
    setSearchingBlock(true);
    try {
      const res = await searchAnime(trimmed, 1, 8);
      setBlockSearchResults(res.data);
    } catch {
      onNotify?.('error', 'Gagal Mencari Anime', 'Periksa koneksi dan coba lagi.');
    } finally {
      setSearchingBlock(false);
    }
  };

  const handleBlockAnime = (malId: number, title: string) => {
    const next = blockAnime(malId, title);
    setBlockedList(next);
    setCuratedList(getCuratedAnime());
    setBlockSearchResults((prev) => prev.filter((a) => a.mal_id !== malId));
    onNotify?.('info', 'Anime Diblokir', `"${title}" disembunyikan dari Cari Anime & Jadwal Musiman.`);
  };

  const handleManualBlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const malId = Number(manualBlockId.trim());
    if (!Number.isInteger(malId) || malId <= 0) {
      onNotify?.('error', 'MAL ID Tidak Valid', 'Masukkan angka ID anime yang valid.');
      return;
    }
    handleBlockAnime(malId, manualBlockTitle.trim() || `Anime #${malId}`);
    setManualBlockId('');
    setManualBlockTitle('');
  };

  const handleUnblock = (entry: BlockedAnimeEntry) => {
    const next = unblockAnime(entry.mal_id);
    setBlockedList(next);
    onNotify?.('success', 'Blokir Dibuka', `"${entry.title}" dapat muncul kembali di hasil pencarian.`);
  };

  const tabs: Array<{ id: AdminTab; label: string; count: number; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'curated', label: 'Pilihan & Rilis Baru', count: curatedList.length, icon: Sparkles },
    { id: 'blocked', label: 'Blokir Anime', count: blockedList.length, icon: Ban },
    { id: 'scores', label: 'Leaderboard Kuis', count: allScores.length, icon: Trophy },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-2xl bg-slate-900/85 backdrop-blur-md border border-amber-500/35 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 mb-1">
            <Shield className="w-4 h-4" />
            <span>
              Panel Admin {session.isDemo ? '· Mode Testing Lokal' : '· Akses Penuh'}
            </span>
          </div>
          <h2 className="font-['Outfit'] text-2xl font-extrabold text-white">
            Kelola Katalog &amp; Moderasi
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Kurasi sorotan anime mendatang, blokir judul yang tidak diinginkan, dan moderasi skor kuis.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            refreshLocal();
            refreshScores();
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 cursor-pointer self-start sm:self-center"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Segarkan Data</span>
        </button>
      </div>

      {/* Info: How Seasonal Updates Work */}
      <div className="p-3.5 rounded-xl bg-indigo-950/40 border border-indigo-500/30 flex items-start gap-2.5 text-xs text-indigo-100 leading-relaxed">
        <Info className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
        <p>
          Daftar anime <strong>Sedang Tayang, Akan Datang, dan Jadwal Musiman</strong> diperbarui <strong>otomatis</strong> setiap musim langsung dari MyAnimeList, AniList &amp; Kitsu — Anda tidak perlu menambahkannya satu per satu. Gunakan panel ini untuk menyorot judul pilihan, memblokir anime tertentu agar tidak muncul (termasuk selain filter otomatis 18+, GL &amp; BL), dan memoderasi skor kuis. Daftar pilihan &amp; blokir saat ini tersimpan di browser ini.
        </p>
      </div>

      {/* Testing Notice */}
      {session.isDemo && (
        <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-200">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <p>
            Anda masuk sebagai <strong>Admin Testing</strong>. Penghapusan skor asli hanya menyembunyikannya di pratinjau lokal agar data produksi tetap aman. Masuk dengan akun Google Admin untuk menghapus skor secara permanen.
          </p>
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
        <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-4">
          <p className="text-xs text-slate-400">Anime Pilihan Admin</p>
          <p className="font-['Outfit'] text-2xl font-extrabold text-amber-300 mt-1">
            {curatedList.length}
          </p>
        </div>
        <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-4">
          <p className="text-xs text-slate-400">Judul Diblokir</p>
          <p className="font-['Outfit'] text-2xl font-extrabold text-rose-300 mt-1">
            {blockedList.length}
          </p>
        </div>
        <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-4">
          <p className="text-xs text-slate-400">Skor Leaderboard ({uniqueTopics} topik)</p>
          <p className="font-['Outfit'] text-2xl font-extrabold text-emerald-300 mt-1">
            {allScores.length}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                isActive
                  ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                  : 'bg-slate-900/85 text-slate-300 hover:text-white border border-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[11px] tabular-nums ${
                  isActive ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-800 text-slate-400'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Curated / Upcoming Highlights */}
      {activeTab === 'curated' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-slate-900/85 border border-slate-800 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-white">
                  Tambahkan Anime ke Pilihan Admin
                </h3>
                <p className="text-xs text-slate-400">
                  Cari dari database atau masukkan judul rilis mendatang secara manual.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowManualForm((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white cursor-pointer"
              >
                {showManualForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{showManualForm ? 'Tutup Form Manual' : 'Input Manual'}</span>
              </button>
            </div>

            {showManualForm && (
              <form
                onSubmit={handleAddManualAnime}
                className="p-4 rounded-xl bg-slate-950/80 border border-amber-500/25 grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Judul Anime *
                  </label>
                  <input
                    type="text"
                    required
                    value={manualTitle}
                    onChange={(e) => setManualTitle(e.target.value)}
                    placeholder="Contoh: Frieren Season 2"
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Musim Tayang
                  </label>
                  <select
                    value={manualSeason}
                    onChange={(e) => setManualSeason(e.target.value as 'winter' | 'spring' | 'summer' | 'fall')}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="winter">Winter (Jan–Mar)</option>
                    <option value="spring">Spring (Apr–Jun)</option>
                    <option value="summer">Summer (Jul–Sep)</option>
                    <option value="fall">Fall (Okt–Des)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Tahun
                  </label>
                  <input
                    type="number"
                    min={1980}
                    max={2035}
                    value={manualYear}
                    onChange={(e) => setManualYear(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Genre Utama
                  </label>
                  <select
                    value={manualGenre}
                    onChange={(e) => setManualGenre(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    {SAFE_ANIME_GENRES.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    URL Poster (opsional)
                  </label>
                  <input
                    type="url"
                    value={manualPoster}
                    onChange={(e) => setManualPoster(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Sinopsis Singkat (opsional)
                  </label>
                  <textarea
                    rows={2}
                    value={manualSynopsis}
                    onChange={(e) => setManualSynopsis(e.target.value)}
                    placeholder="Ringkasan singkat anime yang akan datang..."
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Simpan ke Pilihan Admin</span>
                  </button>
                </div>
              </form>
            )}

            <form onSubmit={handleCuratedSearch} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={curatedSearchQuery}
                  onChange={(e) => setCuratedSearchQuery(e.target.value)}
                  placeholder="Cari anime dari MyAnimeList/AniList untuk disorot..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <button
                type="submit"
                disabled={searchingCurated}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {searchingCurated ? 'Mencari...' : 'Cari'}
              </button>
            </form>

            {curatedSearchResults.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {curatedSearchResults.map((anime) => {
                  const alreadyCurated = curatedIdSet.has(anime.mal_id);
                  const img = anime.images?.jpg?.image_url || anime.images?.jpg?.large_image_url || '';
                  return (
                    <div
                      key={anime.mal_id}
                      className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-950/75 border border-slate-800"
                    >
                      {img ? (
                        <img
                          src={img}
                          alt={anime.title}
                          referrerPolicy="no-referrer"
                          className="w-10 h-14 object-cover rounded-md shrink-0 bg-slate-800"
                        />
                      ) : (
                        <div className="w-10 h-14 rounded-md bg-slate-800 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-white truncate">{anime.title}</p>
                        <p className="text-[11px] text-slate-400">
                          {[anime.type, anime.year].filter(Boolean).join(' · ') || 'Anime'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={alreadyCurated}
                        onClick={() => handleAddCurated(anime)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer ${
                          alreadyCurated
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 cursor-default'
                            : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        }`}
                      >
                        {alreadyCurated ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                        <span>{alreadyCurated ? 'Dipilih' : 'Sorot'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-slate-900/85 border border-slate-800 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center gap-2 text-xs font-bold text-amber-300">
              <Sparkles className="w-4 h-4" />
              <span>Daftar Pilihan Admin Saat Ini ({curatedList.length})</span>
            </div>

            {curatedList.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Belum ada anime pilihan admin. Cari atau tambahkan manual di atas agar tampil di bagian atas halaman Cari Anime.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {curatedList.map((anime) => {
                  const img = anime.images?.jpg?.image_url || anime.images?.jpg?.large_image_url || '';
                  return (
                    <div
                      key={anime.mal_id}
                      className="p-3.5 flex items-center gap-3 hover:bg-slate-800/35 transition-colors"
                    >
                      {img ? (
                        <img
                          src={img}
                          alt={anime.title}
                          referrerPolicy="no-referrer"
                          className="w-10 h-14 rounded-md object-cover shrink-0 bg-slate-800"
                        />
                      ) : (
                        <div className="w-10 h-14 rounded-md bg-slate-800 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-bold text-white truncate">{anime.title}</p>
                        <p className="text-[11px] text-slate-400">
                          {[anime.season ? anime.season.toUpperCase() : '', anime.year, anime.genres?.[0]?.name]
                            .filter(Boolean)
                            .join(' · ') || 'Anime Pilihan'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveCurated(anime)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300 text-xs font-semibold cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Blocked Anime */}
      {activeTab === 'blocked' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-slate-900/85 border border-slate-800 p-4 sm:p-5 space-y-4">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white">
                Blokir Judul dari Pencarian
              </h3>
              <p className="text-xs text-slate-400">
                Anime berlabel 18+ (Ecchi/Erotica/Hentai), Girls Love (Yuri), dan Boys Love (Yaoi) sudah difilter otomatis. Gunakan daftar ini untuk memblokir judul tambahan.
              </p>
            </div>

            <form onSubmit={handleBlockSearch} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={blockSearchQuery}
                  onChange={(e) => setBlockSearchQuery(e.target.value)}
                  placeholder="Cari judul anime yang ingin disembunyikan..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
              <button
                type="submit"
                disabled={searchingBlock}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {searchingBlock ? 'Mencari...' : 'Cari'}
              </button>
            </form>

            {blockSearchResults.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {blockSearchResults.map((anime) => {
                  const isBlocked = blockedIdSet.has(anime.mal_id);
                  const img = anime.images?.jpg?.image_url || anime.images?.jpg?.large_image_url || '';
                  return (
                    <div
                      key={anime.mal_id}
                      className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-950/75 border border-slate-800"
                    >
                      {img ? (
                        <img
                          src={img}
                          alt={anime.title}
                          referrerPolicy="no-referrer"
                          className="w-10 h-14 object-cover rounded-md shrink-0 bg-slate-800"
                        />
                      ) : (
                        <div className="w-10 h-14 rounded-md bg-slate-800 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-white truncate">{anime.title}</p>
                        <p className="text-[11px] text-slate-400">ID: {anime.mal_id}</p>
                      </div>
                      <button
                        type="button"
                        disabled={isBlocked}
                        onClick={() => handleBlockAnime(anime.mal_id, anime.title)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-600/40 border border-rose-500/40 text-rose-200 text-[11px] font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        <Ban className="w-3 h-3" />
                        <span>{isBlocked ? 'Diblokir' : 'Blokir'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <form
              onSubmit={handleManualBlockSubmit}
              className="pt-3 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-2"
            >
              <input
                type="number"
                min={1}
                value={manualBlockId}
                onChange={(e) => setManualBlockId(e.target.value)}
                placeholder="MAL ID (angka)"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
              <input
                type="text"
                value={manualBlockTitle}
                onChange={(e) => setManualBlockTitle(e.target.value)}
                placeholder="Judul anime (opsional)"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-rose-600/30 border border-slate-700 hover:border-rose-500/40 text-xs font-semibold text-rose-200 cursor-pointer"
              >
                + Blokir via ID
              </button>
            </form>
          </div>

          <div className="rounded-2xl bg-slate-900/85 border border-slate-800 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center gap-2 text-xs font-bold text-rose-300">
              <Ban className="w-4 h-4" />
              <span>Daftar Anime Diblokir ({blockedList.length})</span>
            </div>

            {blockedList.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Belum ada judul tambahan yang diblokir secara manual.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {blockedList.map((item) => (
                  <div
                    key={item.mal_id}
                    className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-800/35 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-white truncate">{item.title}</p>
                      <p className="text-[11px] text-slate-400 tabular-nums">ID: {item.mal_id}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUnblock(item)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-emerald-600/25 border border-slate-700 hover:border-emerald-500/40 text-emerald-300 text-xs font-semibold cursor-pointer shrink-0"
                    >
                      Buka Blokir
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Leaderboard Moderation */}
      {activeTab === 'scores' && (
        <div className="rounded-2xl bg-slate-900/85 border border-slate-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center gap-2 text-xs font-bold text-amber-300">
            <Trophy className="w-4 h-4" />
            <span>Daftar Skor Kuis ({allScores.length})</span>
          </div>

          {loadingScores ? (
            <div className="p-8 text-center text-xs text-slate-400">Memuat skor kuis...</div>
          ) : allScores.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">Belum ada skor kuis tercatat.</div>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {allScores.map((entry) => {
                const isDemo = entry.id.startsWith('demo_');
                return (
                  <div
                    key={entry.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-800/40 transition-colors tabular-nums"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-white">{entry.playerName}</span>
                        {isDemo && (
                          <span className="text-[11px] font-semibold text-amber-300">· Demo</span>
                        )}
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="text-indigo-300 font-medium truncate max-w-[220px]">
                          {entry.quizTitle}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Skor <strong className="text-emerald-300">{entry.score}</strong> · Akurasi {entry.accuracy}% ({entry.correctCount}/{entry.totalQuestions}) · Waktu {entry.durationSec}d
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleModerateScore(entry)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300 text-xs font-semibold cursor-pointer shrink-0 self-start sm:self-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isDemo ? 'Hapus Demo' : session.isDemo ? 'Sembunyikan' : 'Hapus'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

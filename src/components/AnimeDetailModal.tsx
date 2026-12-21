import React, { useState, useEffect, useMemo } from 'react';
import {
  CollectionItem,
  JikanAnime,
  WatchStatus,
  TierRank,
  AnimeCharacter,
  AnimeStaff,
} from '../types';
import {
  getAnimeCharactersAndStaff,
  getCachedTranslatedSynopsis,
  translateSynopsisToIndonesian,
} from '../services/jikanApi';
import {
  X,
  Star,
  ExternalLink,
  Check,
  Sparkles,
  Play,
  Bookmark,
  Trash2,
  BookOpen,
  Users,
  Briefcase,
  Mic,
  ArrowRight,
  User as UserIcon,
  Search,
  Filter,
  Languages,
  PenLine,
} from 'lucide-react';

interface AnimeDetailModalProps {
  anime: JikanAnime | CollectionItem | null;
  collectionItem?: CollectionItem;
  onClose: () => void;
  onSaveToCollection: (
    anime: JikanAnime | CollectionItem,
    status: WatchStatus,
    tier: TierRank,
    userRating?: number,
    userNotes?: string,
    episodesWatched?: number
  ) => void;
  onRemoveFromCollection?: (mal_id: number) => void;
}

export const AnimeDetailModal: React.FC<AnimeDetailModalProps> = ({
  anime,
  collectionItem,
  onClose,
  onSaveToCollection,
  onRemoveFromCollection,
}) => {
  if (!anime) return null;

  const [status, setStatus] = useState<WatchStatus>(collectionItem?.status || 'plan_to_watch');
  const [tier, setTier] = useState<TierRank>(collectionItem?.tier || 'none');
  const [userRating, setUserRating] = useState<number>(collectionItem?.user_rating || 0);
  const [userNotes, setUserNotes] = useState<string>(collectionItem?.user_notes || '');
  const [episodesWatched, setEpisodesWatched] = useState<number>(
    collectionItem?.episodes_watched || 0
  );
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Tab & Character/Staff State
  const [activeTab, setActiveTab] = useState<'overview' | 'characters' | 'staff' | 'review'>('overview');
  const [characters, setCharacters] = useState<AnimeCharacter[]>([]);
  const [staff, setStaff] = useState<AnimeStaff[]>([]);
  const [loadingCharStaff, setLoadingCharStaff] = useState(false);
  const [charRoleFilter, setCharRoleFilter] = useState<'all' | 'main' | 'supporting'>('all');
  const [charSearchQuery, setCharSearchQuery] = useState('');
  const [staffSearchQuery, setStaffSearchQuery] = useState('');

  // Indonesian Synopsis Translation State
  const rawSynopsis = anime.synopsis || 'Tidak ada sinopsis yang tersedia untuk anime ini.';
  const [synopsisLang, setSynopsisLang] = useState<'id' | 'en'>('id');
  const [translatedSynopsis, setTranslatedSynopsis] = useState<string | null>(() =>
    getCachedTranslatedSynopsis(anime.mal_id)
  );
  const [translatingSynopsis, setTranslatingSynopsis] = useState(false);
  const [translationError, setTranslationError] = useState<string | null>(null);

  useEffect(() => {
    if (collectionItem) {
      setStatus(collectionItem.status);
      setTier(collectionItem.tier || 'none');
      setUserRating(collectionItem.user_rating || 0);
      setUserNotes(collectionItem.user_notes || '');
      setEpisodesWatched(collectionItem.episodes_watched || 0);
    }
  }, [collectionItem]);

  // Auto-translate English synopsis to Indonesian when modal opens (debounced to prevent burst rate limits)
  useEffect(() => {
    let active = true;
    const cached = getCachedTranslatedSynopsis(anime.mal_id);
    setTranslatedSynopsis(cached);
    setTranslationError(null);
    setTranslatingSynopsis(false);

    if (
      synopsisLang !== 'id' ||
      cached ||
      !rawSynopsis ||
      rawSynopsis === 'Tidak ada sinopsis yang tersedia untuk anime ini.'
    ) {
      return () => {
        active = false;
      };
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      if (!active) return;
      setTranslatingSynopsis(true);
      translateSynopsisToIndonesian(anime.mal_id, anime.title, rawSynopsis, controller.signal)
        .then((res) => {
          if (active) {
            setTranslatedSynopsis(res);
            setTranslatingSynopsis(false);
          }
        })
        .catch((err: unknown) => {
          if (active && !(err instanceof DOMException && err.name === 'AbortError')) {
            setTranslationError(err instanceof Error ? err.message : 'Terjemahan belum tersedia.');
            setTranslatingSynopsis(false);
          }
        });
    }, 350);

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [anime.mal_id, anime.title, rawSynopsis, synopsisLang]);

  // Fetch Characters and Staff
  useEffect(() => {
    if (!anime.mal_id) return;
    let isMounted = true;
    setLoadingCharStaff(true);

    getAnimeCharactersAndStaff(anime.mal_id)
      .then((data) => {
        if (isMounted) {
          setCharacters(data.characters);
          setStaff(data.staff);
          setLoadingCharStaff(false);
        }
      })
      .catch(() => {
        if (isMounted) setLoadingCharStaff(false);
      });

    return () => {
      isMounted = false;
    };
  }, [anime.mal_id]);

  const title = anime.title;
  const titleEnglish = (anime as JikanAnime).title_english;
  const titleJapanese = (anime as JikanAnime).title_japanese;
  const imageUrl =
    (anime as CollectionItem).image_url ||
    (anime as JikanAnime).images?.jpg?.large_image_url ||
    (anime as JikanAnime).images?.jpg?.image_url ||
    '';
  const score = anime.score;
  const rank = (anime as JikanAnime).rank;
  const popularity = (anime as JikanAnime).popularity;
  const episodes = (anime as JikanAnime).episodes ?? (anime as CollectionItem).total_episodes;
  const type = anime.type || 'TV';
  const year = anime.year;
  const malUrl = anime.url || `https://myanimelist.net/anime/${anime.mal_id}`;
  const trailerEmbed =
    (anime as CollectionItem).trailer_embed_url ||
    (anime as JikanAnime).trailer?.embed_url;

  const genres: string[] = (anime as JikanAnime | CollectionItem).genres
    ? typeof (anime as any).genres[0] === 'string'
      ? ((anime as CollectionItem).genres)
      : ((anime as JikanAnime).genres || []).map((g) => g.name)
    : [];

  const studios: string[] = (anime as JikanAnime | CollectionItem).studios
    ? typeof (anime as any).studios[0] === 'string'
      ? ((anime as CollectionItem).studios || [])
      : ((anime as JikanAnime).studios || []).map((s) => s.name)
    : [];

  const filteredCharacters = useMemo(() => {
    return characters.filter((c) => {
      if (charRoleFilter === 'main' && c.role.toUpperCase() !== 'MAIN') return false;
      if (charRoleFilter === 'supporting' && c.role.toUpperCase() === 'MAIN') return false;
      if (charSearchQuery.trim()) {
        const q = charSearchQuery.toLowerCase().trim();
        const matchName = c.name.toLowerCase().includes(q);
        const matchNative = c.nativeName?.toLowerCase().includes(q);
        const matchVA = c.voiceActor?.name.toLowerCase().includes(q);
        return matchName || matchNative || matchVA;
      }
      return true;
    });
  }, [characters, charRoleFilter, charSearchQuery]);

  const mainCharacters = useMemo(
    () => characters.filter((c) => c.role.toUpperCase() === 'MAIN'),
    [characters]
  );
  const supportingCharacters = useMemo(
    () => characters.filter((c) => c.role.toUpperCase() !== 'MAIN'),
    [characters]
  );

  const filteredStaff = useMemo(() => {
    if (!staffSearchQuery.trim()) return staff;
    const q = staffSearchQuery.toLowerCase().trim();
    return staff.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q) ||
        s.nativeName?.toLowerCase().includes(q)
    );
  }, [staff, staffSearchQuery]);

  const handleRetryTranslation = async () => {
    setTranslatingSynopsis(true);
    setTranslationError(null);
    try {
      const res = await translateSynopsisToIndonesian(anime.mal_id, title, rawSynopsis);
      setTranslatedSynopsis(res);
      setSynopsisLang('id');
    } catch (err: unknown) {
      setTranslationError(err instanceof Error ? err.message : 'Gagal menerjemahkan sinopsis.');
    } finally {
      setTranslatingSynopsis(false);
    }
  };

  const handleSave = () => {
    onSaveToCollection(
      anime,
      status,
      tier,
      userRating > 0 ? userRating : undefined,
      userNotes.trim() ? userNotes.trim() : undefined,
      episodesWatched
    );
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 600);
  };

  const displayedSynopsis =
    synopsisLang === 'id' ? translatedSynopsis || rawSynopsis : rawSynopsis;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
      >
        {/* Header Bar with Tabs */}
        <div className="sticky top-0 z-20 flex flex-col sm:flex-row sm:items-center justify-between px-5 py-3 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-300 font-semibold">
            <span className="text-indigo-300 uppercase">{type}</span>
            {year && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-slate-400">{year}</span>
              </>
            )}
          </div>

          {/* Tab Navigation */}
          <div className="flex items-center gap-1 bg-slate-950/80 p-1 rounded-xl border border-slate-800 self-start sm:self-center overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'overview'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Ringkasan</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('characters')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'characters'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Karakter{characters.length > 0 ? ` (${characters.length})` : ''}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('staff')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'staff'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Staf{staff.length > 0 ? ` (${staff.length})` : ''}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('review')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'review'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>Review Saya</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors absolute sm:relative top-3 right-4 sm:top-auto sm:right-auto cursor-pointer"
            title="Tutup Modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="overflow-y-auto p-5 sm:p-6 space-y-6 flex-1">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Left Column */}
              <div className="space-y-4">
                <div className="relative aspect-[3/4.2] rounded-xl overflow-hidden shadow-2xl border border-slate-700 bg-slate-950">
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt={title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-4 text-center text-sm text-slate-400">
                      {title}
                    </div>
                  )}
                  {score && (
                    <div className="absolute top-3 right-3 flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-950/85 backdrop-blur-md border border-amber-500/30 text-amber-300 text-sm font-bold shadow-lg tabular-nums">
                      <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                      <span>{score.toFixed(2)}</span>
                    </div>
                  )}
                </div>

                <div className="bg-slate-950/80 rounded-xl p-3.5 border border-slate-800 space-y-2 text-xs tabular-nums">
                  {episodes && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">Total Episode:</span>
                      <span className="font-semibold text-white">{episodes} Ep</span>
                    </div>
                  )}
                  {studios.length > 0 && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400 shrink-0">Studio:</span>
                      <span className="font-semibold text-white text-right">{studios.join(', ')}</span>
                    </div>
                  )}
                  {rank && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">Peringkat MAL:</span>
                      <span className="font-semibold text-amber-400">#{rank}</span>
                    </div>
                  )}
                  {popularity && (
                    <div className="flex justify-between">
                      <span className="text-slate-400">Popularitas:</span>
                      <span className="font-semibold text-indigo-300">#{popularity}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-slate-800/80">
                    <a
                      href={malUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1.5 justify-center py-1 rounded hover:bg-indigo-950/40"
                    >
                      <span>Buka di MyAnimeList</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>

              {/* Right Column */}
              <div className="md:col-span-2 space-y-5">
                <div>
                  <h2 className="font-['Outfit'] text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                    {title}
                  </h2>
                  {titleEnglish && titleEnglish !== title && (
                    <p className="text-sm text-slate-300 mt-0.5">{titleEnglish}</p>
                  )}
                  {titleJapanese && (
                    <p className="text-xs text-slate-400 mt-0.5">{titleJapanese}</p>
                  )}

                  {genres.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 mt-2.5 text-xs text-indigo-300">
                      {genres.map((g, idx) => (
                        <React.Fragment key={g}>
                          {idx > 0 && <span aria-hidden="true" className="text-slate-600">·</span>}
                          <span>{g}</span>
                        </React.Fragment>
                      ))}
                    </div>
                  )}
                </div>

                {/* Synopsis with Indonesian / English Switcher */}
                <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-300 uppercase tracking-wider">
                      <Languages className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Sinopsis</span>
                    </div>

                    <div className="flex items-center gap-1 p-0.5 bg-slate-900 rounded-lg border border-slate-800">
                      <button
                        type="button"
                        onClick={() => setSynopsisLang('id')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                          synopsisLang === 'id'
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Indonesia
                      </button>
                      <button
                        type="button"
                        onClick={() => setSynopsisLang('en')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                          synopsisLang === 'en'
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        English (Asli)
                      </button>
                    </div>
                  </div>

                  {synopsisLang === 'id' && translatingSynopsis && !translatedSynopsis ? (
                    <div className="py-3 space-y-2">
                      <p className="text-xs text-indigo-300">Menerjemahkan sinopsis ke Bahasa Indonesia...</p>
                      <div className="h-3 bg-slate-800 rounded w-full animate-pulse" />
                      <div className="h-3 bg-slate-800 rounded w-5/6 animate-pulse" />
                      <div className="h-3 bg-slate-800 rounded w-4/6 animate-pulse" />
                    </div>
                  ) : (
                    <>
                      <p className="text-sm text-slate-200 leading-relaxed max-h-48 overflow-y-auto pr-1 whitespace-pre-line">
                        {displayedSynopsis}
                      </p>
                      {synopsisLang === 'id' && translationError && !translatedSynopsis && (
                        <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-amber-300">
                          <span>Menampilkan teks asli ({translationError})</span>
                          <button
                            type="button"
                            onClick={handleRetryTranslation}
                            className="underline hover:text-white cursor-pointer"
                          >
                            Terjemahkan Ulang
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Quick Character Preview */}
                <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-300 uppercase tracking-wider">
                      <Users className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Karakter Utama ({mainCharacters.length || characters.length})</span>
                    </div>
                    {characters.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('characters')}
                        className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <span>Lihat Semua ({characters.length})</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {loadingCharStaff && characters.length === 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="h-16 rounded-lg bg-slate-800/60 animate-pulse" />
                      ))}
                    </div>
                  ) : characters.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {(mainCharacters.length > 0 ? mainCharacters : characters)
                        .slice(0, 4)
                        .map((char) => (
                          <div
                            key={char.id}
                            onClick={() => setActiveTab('characters')}
                            className="flex items-center gap-2 p-2 rounded-lg bg-slate-900/80 border border-slate-800/80 hover:border-indigo-500/40 transition-colors cursor-pointer group"
                          >
                            <img
                              src={char.image || ''}
                              alt={char.name}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-md object-cover flex-shrink-0 bg-slate-800"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-white truncate group-hover:text-indigo-300">
                                {char.name}
                              </p>
                              {char.voiceActor ? (
                                <p className="text-[10px] text-indigo-400 truncate flex items-center gap-0.5">
                                  <Mic className="w-2.5 h-2.5 flex-shrink-0" />
                                  <span>{char.voiceActor.name}</span>
                                </p>
                              ) : (
                                <span className="text-[10px] text-slate-500">
                                  {char.role === 'MAIN' ? 'Utama' : 'Pendukung'}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 italic">
                      {loadingCharStaff ? 'Memuat karakter...' : 'Data karakter belum tersedia.'}
                    </p>
                  )}
                </div>

                {/* Trailer Embed */}
                {trailerEmbed && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-300 uppercase tracking-wider">
                      <Play className="w-3.5 h-3.5 text-rose-400" />
                      <span>Official Trailer</span>
                    </div>
                    <div className="aspect-video w-full rounded-xl overflow-hidden border border-slate-800 bg-slate-950 shadow-lg">
                      <iframe
                        src={trailerEmbed}
                        title="Anime Trailer"
                        className="w-full h-full"
                        allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  </div>
                )}

                {/* User Customization Box */}
                <div className="p-5 rounded-2xl bg-indigo-950/30 border border-indigo-500/30 space-y-4">
                  <h3 className="font-['Outfit'] text-base font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-indigo-400" />
                    <span>Pengaturan Koleksi & Tier List Anda</span>
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Status Tontonan:
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setStatus('watched')}
                          className={`py-2 px-2 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                            status === 'watched'
                              ? 'bg-emerald-600 border-emerald-400 text-white shadow-md'
                              : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          Selesai
                        </button>
                        <button
                          type="button"
                          onClick={() => setStatus('watching')}
                          className={`py-2 px-2 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                            status === 'watching'
                              ? 'bg-sky-600 border-sky-400 text-white shadow-md'
                              : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          Nonton
                        </button>
                        <button
                          type="button"
                          onClick={() => setStatus('plan_to_watch')}
                          className={`py-2 px-2 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                            status === 'plan_to_watch'
                              ? 'bg-amber-600 border-amber-400 text-white shadow-md'
                              : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          Wishlist
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Tier List:
                      </label>
                      <div className="grid grid-cols-6 gap-1">
                        {(['S', 'A', 'B', 'C', 'D', 'none'] as TierRank[]).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setTier(t)}
                            className={`py-2 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                              tier === t
                                ? t === 'S'
                                  ? 'bg-rose-600 border-rose-400 text-white shadow-md'
                                  : t === 'A'
                                  ? 'bg-amber-600 border-amber-400 text-white shadow-md'
                                  : t === 'B'
                                  ? 'bg-yellow-600 border-yellow-400 text-white shadow-md'
                                  : t === 'C'
                                  ? 'bg-emerald-600 border-emerald-400 text-white shadow-md'
                                  : t === 'D'
                                  ? 'bg-blue-600 border-blue-400 text-white shadow-md'
                                  : 'bg-slate-700 border-slate-500 text-white'
                                : 'bg-slate-900 border-slate-700 text-slate-400 hover:bg-slate-800'
                            }`}
                          >
                            {t === 'none' ? '-' : t}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-indigo-500/20">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Rating Pribadi (1 - 10):
                      </label>
                      <div className="flex items-center gap-1">
                        <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                        <select
                          value={userRating}
                          onChange={(e) => setUserRating(Number(e.target.value))}
                          className="px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        >
                          <option value="0">Belum Dinilai</option>
                          {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((r) => (
                            <option key={r} value={r}>
                              {r} / 10
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Episode Ditonton:
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="0"
                          max={episodes || 9999}
                          value={episodesWatched}
                          onChange={(e) =>
                            setEpisodesWatched(Math.max(0, parseInt(e.target.value) || 0))
                          }
                          className="w-24 px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                        <span className="text-xs text-slate-400">
                          / {episodes ? `${episodes} Ep` : 'Tidak diketahui'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Catatan & Review Pribadi:
                    </label>
                    <textarea
                      rows={2}
                      value={userNotes}
                      onChange={(e) => setUserNotes(e.target.value)}
                      placeholder="Tuliskan kesan, karakter favorit, atau catatan penting..."
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CHARACTERS */}
          {activeTab === 'characters' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-400 mr-1 flex items-center gap-1">
                    <Filter className="w-3.5 h-3.5" />
                    <span>Filter:</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setCharRoleFilter('all')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      charRoleFilter === 'all'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    Semua ({characters.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCharRoleFilter('main')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      charRoleFilter === 'main'
                        ? 'bg-amber-600 text-white'
                        : 'bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    Utama ({mainCharacters.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCharRoleFilter('supporting')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      charRoleFilter === 'supporting'
                        ? 'bg-slate-700 text-white'
                        : 'bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    Pendukung ({supportingCharacters.length})
                  </button>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={charSearchQuery}
                    onChange={(e) => setCharSearchQuery(e.target.value)}
                    placeholder="Cari karakter / seiyuu..."
                    className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {loadingCharStaff && characters.length === 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                  {Array.from({ length: 9 }).map((_, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 animate-pulse flex gap-3 items-center"
                    >
                      <div className="w-16 h-20 bg-slate-800 rounded-lg flex-shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-slate-800 rounded w-3/4" />
                        <div className="h-3 bg-slate-800/60 rounded w-1/2" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : filteredCharacters.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                  {filteredCharacters.map((char) => {
                    const isMain = char.role.toUpperCase() === 'MAIN';
                    return (
                      <div
                        key={char.id}
                        className="flex flex-col justify-between p-3 rounded-xl bg-slate-950/80 border border-slate-800/90 hover:border-indigo-500/50 transition-all shadow-md group"
                      >
                        <div className="flex gap-3 items-start">
                          <div className="relative w-16 h-20 rounded-lg overflow-hidden bg-slate-900 flex-shrink-0 border border-slate-800">
                            {char.image ? (
                              <img
                                src={char.image}
                                alt={char.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-slate-600">
                                <UserIcon className="w-6 h-6" />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <span
                              className={`text-[10px] font-bold ${
                                isMain ? 'text-amber-300' : 'text-slate-400'
                              }`}
                            >
                              {isMain ? 'Karakter Utama' : 'Pendukung'}
                            </span>
                            <h4 className="font-['Outfit'] font-bold text-sm text-white mt-0.5 group-hover:text-indigo-300 line-clamp-1">
                              {char.name}
                            </h4>
                            {char.nativeName && (
                              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                                {char.nativeName}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center gap-2">
                          {char.voiceActor ? (
                            <div className="flex items-center gap-2 min-w-0">
                              {char.voiceActor.image ? (
                                <img
                                  src={char.voiceActor.image}
                                  alt={char.voiceActor.name}
                                  referrerPolicy="no-referrer"
                                  className="w-7 h-7 rounded-full object-cover border border-indigo-500/30 flex-shrink-0"
                                />
                              ) : (
                                <div className="w-7 h-7 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 flex-shrink-0">
                                  <UserIcon className="w-3.5 h-3.5" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-indigo-300 truncate">
                                  {char.voiceActor.name}
                                </p>
                                <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                  <Mic className="w-2.5 h-2.5 text-indigo-400" />
                                  <span>Seiyuu (Jepang)</span>
                                </span>
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-500 italic">
                              Pengisi suara belum tercatat
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-12 px-4 bg-slate-950/40 rounded-xl border border-slate-800">
                  <Users className="w-10 h-10 text-slate-500 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-white">
                    Tidak ada karakter yang cocok
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PRODUCTION STAFF */}
          {activeTab === 'staff' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-300 uppercase tracking-wider">
                  <Briefcase className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Tim Produksi & Kreator ({staff.length})</span>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={staffSearchQuery}
                    onChange={(e) => setStaffSearchQuery(e.target.value)}
                    placeholder="Cari nama staf / posisi..."
                    className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {loadingCharStaff && staff.length === 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 animate-pulse flex gap-3 items-center"
                    >
                      <div className="w-12 h-12 bg-slate-800 rounded-full flex-shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-slate-800 rounded w-3/4" />
                        <div className="h-3 bg-slate-800/60 rounded w-1/2" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : filteredStaff.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                  {filteredStaff.map((person) => (
                    <div
                      key={person.id}
                      className="flex items-center gap-3 p-3 rounded-xl bg-slate-950/80 border border-slate-800/90 hover:border-indigo-500/50 transition-all shadow-md group"
                    >
                      {person.image ? (
                        <img
                          src={person.image}
                          alt={person.name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-full object-cover border border-slate-700 flex-shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-400 flex-shrink-0">
                          <UserIcon className="w-5 h-5" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold text-indigo-300 truncate">
                          {person.role}
                        </p>
                        <h4 className="font-['Outfit'] font-bold text-sm text-white group-hover:text-indigo-300 truncate">
                          {person.name}
                        </h4>
                        {person.nativeName && (
                          <p className="text-[11px] text-slate-400 truncate">
                            {person.nativeName}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12 px-4 bg-slate-950/40 rounded-xl border border-slate-800">
                  <Briefcase className="w-10 h-10 text-slate-500 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-white">Tidak ada staf yang cocok</p>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: PERSONAL REVIEW & NOTES */}
          {activeTab === 'review' && (
            <div className="space-y-5">
              <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="font-['Outfit'] text-lg font-bold text-white flex items-center gap-2">
                      <PenLine className="w-4 h-4 text-indigo-400" />
                      <span>Review & Catatan Pribadi</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Catatan ini tersimpan khusus di koleksi pribadimu untuk &ldquo;{title}&rdquo;.
                    </p>
                  </div>
                  {userRating > 0 && (
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300 text-sm font-bold tabular-nums">
                      <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                      <span>{userRating} / 10</span>
                    </div>
                  )}
                </div>

                {/* Interactive 1-10 Star Rating */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-300">
                      Rating Menurutmu (1 - 10):
                    </label>
                    {userRating > 0 && (
                      <button
                        type="button"
                        onClick={() => setUserRating(0)}
                        className="text-[11px] text-slate-400 hover:text-rose-300 cursor-pointer"
                      >
                        Reset Rating
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => {
                      const active = val <= userRating;
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setUserRating(val)}
                          className={`w-9 h-9 rounded-lg border text-xs font-bold flex items-center justify-center gap-0.5 transition-all cursor-pointer tabular-nums ${
                            active
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                              : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white hover:border-slate-500'
                          }`}
                          title={`Beri nilai ${val}/10`}
                        >
                          <span>{val}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Status & Tier Quick Selector */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-300">
                      Status Tontonan:
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setStatus('watched')}
                        className={`py-2 px-2 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                          status === 'watched'
                            ? 'bg-emerald-600 border-emerald-400 text-white'
                            : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        Selesai
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatus('watching')}
                        className={`py-2 px-2 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                          status === 'watching'
                            ? 'bg-sky-600 border-sky-400 text-white'
                            : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        Nonton
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatus('plan_to_watch')}
                        className={`py-2 px-2 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                          status === 'plan_to_watch'
                            ? 'bg-amber-600 border-amber-400 text-white'
                            : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        Wishlist
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-300">
                      Tier Pribadi:
                    </label>
                    <div className="grid grid-cols-6 gap-1">
                      {(['S', 'A', 'B', 'C', 'D', 'none'] as TierRank[]).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setTier(t)}
                          className={`py-2 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                            tier === t
                              ? t === 'S'
                                ? 'bg-rose-600 border-rose-400 text-white'
                                : t === 'A'
                                ? 'bg-amber-600 border-amber-400 text-white'
                                : t === 'B'
                                ? 'bg-yellow-600 border-yellow-400 text-white'
                                : t === 'C'
                                ? 'bg-emerald-600 border-emerald-400 text-white'
                                : t === 'D'
                                ? 'bg-blue-600 border-blue-400 text-white'
                                : 'bg-slate-700 border-slate-500 text-white'
                              : 'bg-slate-900 border-slate-700 text-slate-400 hover:bg-slate-800'
                          }`}
                        >
                          {t === 'none' ? '-' : t}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Personal Review Textarea */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-300">
                      Tulis Review Pribadimu:
                    </label>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {userNotes.length} karakter
                    </span>
                  </div>
                  <textarea
                    rows={7}
                    value={userNotes}
                    onChange={(e) => setUserNotes(e.target.value)}
                    placeholder="Bagaimana pendapatmu tentang cerita, animasi, musik, karakter favorit, atau momen paling berkesan di anime ini?"
                    className="w-full px-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 leading-relaxed"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="sticky bottom-0 z-20 flex items-center justify-between px-5 py-3.5 bg-slate-900/95 backdrop-blur-md border-t border-slate-800">
          <div>
            {collectionItem &&
              onRemoveFromCollection &&
              (!showDeleteConfirm ? (
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:text-white hover:bg-rose-600/20 border border-rose-500/20 transition-all cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Hapus dari Koleksi</span>
                </button>
              ) : (
                <div className="flex items-center gap-2 bg-rose-950/70 border border-rose-500/40 px-3 py-1.5 rounded-xl">
                  <span className="text-xs text-rose-200 font-medium">Hapus anime ini?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onRemoveFromCollection(anime.mal_id);
                      onClose();
                    }}
                    className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
                  >
                    Ya, Hapus
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(false)}
                    className="px-2 py-1 rounded-lg text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-1.5 px-6 py-2 rounded-xl text-xs sm:text-sm font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
            >
              {savedSuccess ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Tersimpan!</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-4 h-4" />
                  <span>Simpan ke Koleksi</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

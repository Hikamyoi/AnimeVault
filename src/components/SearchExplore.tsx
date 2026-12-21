import React, { useState, useEffect } from 'react';
import { JikanAnime, CollectionItem, WatchStatus, TierRank } from '../types';
import { searchAnime, getTopAnime, getSeasonalAnime, SAFE_ANIME_GENRES } from '../services/jikanApi';
import { getCuratedAnime, getBlockedAnimeIds } from '../services/catalogStore';
import { detectCalendarSeason } from '../utils/seasonTheme';
import {
  Search,
  Star,
  Check,
  Info,
  Tv,
  Calendar,
  AlertCircle,
  Flame,
  ChevronDown,
  Trash2,
  ShieldCheck,
  Tags,
  X,
  CalendarDays,
  Sparkles,
} from 'lucide-react';

interface SearchExploreProps {
  collection: CollectionItem[];
  onAddToCollection: (anime: JikanAnime, status: WatchStatus, tier?: TierRank) => void;
  onRemoveFromCollection?: (mal_id: number) => void;
  onOpenDetails: (anime: JikanAnime) => void;
  searchQueryInputRef?: React.RefObject<HTMLInputElement | null>;
}

export const SearchExplore: React.FC<SearchExploreProps> = ({
  collection,
  onAddToCollection,
  onRemoveFromCollection,
  onOpenDetails,
  searchQueryInputRef,
}) => {
  const [query, setQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState<string>('');
  const [results, setResults] = useState<JikanAnime[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<'popular' | 'airing' | 'upcoming' | 'top' | 'seasonal'>('popular');
  const [selectedSeason, setSelectedSeason] = useState<'winter' | 'spring' | 'summer' | 'fall'>(() =>
    detectCalendarSeason()
  );
  const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());
  const [curatedAnime, setCuratedAnime] = useState<JikanAnime[]>([]);
  const [openDropdownId, setOpenDropdownId] = useState<number | null>(null);

  const seasonOptions: Array<{ id: 'winter' | 'spring' | 'summer' | 'fall'; label: string }> = [
    { id: 'winter', label: 'Winter' },
    { id: 'spring', label: 'Spring' },
    { id: 'summer', label: 'Summer' },
    { id: 'fall', label: 'Fall' },
  ];

  const currentYear = new Date().getFullYear();
  const yearOptions = Array.from({ length: 7 }, (_, i) => currentYear + 1 - i);

  const quickCategories = [
    { id: 'popular', label: 'Paling Populer', heading: 'Rekomendasi Anime Terpopuler', icon: Flame, filterType: 'bypopularity' as const },
    { id: 'airing', label: 'Sedang Tayang (Airing)', heading: 'Anime Sedang Tayang Musim Ini', icon: Tv, filterType: 'airing' as const },
    { id: 'upcoming', label: 'Akan Datang (Upcoming)', heading: 'Anime Akan Datang (Upcoming)', icon: Calendar, filterType: 'upcoming' as const },
    { id: 'seasonal', label: 'Jadwal Musiman', heading: 'Jadwal Rilis Anime Musiman', icon: CalendarDays, filterType: 'bypopularity' as const },
    { id: 'top', label: 'Top Rating', heading: 'Anime Rating Tertinggi', icon: Star, filterType: 'favorite' as const },
  ];

  const popularSuggestions = [
    'Attack on Titan',
    'Frieren',
    'Solo Leveling',
    'Demon Slayer',
    'Naruto',
    'One Piece',
    'Jujutsu Kaisen',
    'Bleach',
  ];

  useEffect(() => {
    const blocked = getBlockedAnimeIds();
    setCuratedAnime(getCuratedAnime().filter((a) => !blocked.has(a.mal_id)));
    loadExploreData('popular', '');
  }, []);

  const loadExploreData = async (
    filterKey: 'popular' | 'airing' | 'upcoming' | 'top' | 'seasonal',
    genreOverride = selectedGenre,
    seasonOverride = selectedSeason,
    yearOverride = selectedYear
  ) => {
    setActiveFilter(filterKey);
    setLoading(true);
    setError(null);
    try {
      const blocked = getBlockedAnimeIds();
      setCuratedAnime(getCuratedAnime().filter((a) => !blocked.has(a.mal_id)));

      if (filterKey === 'seasonal') {
        const data = await getSeasonalAnime(
          seasonOverride,
          yearOverride,
          24,
          genreOverride || undefined
        );
        setResults(data.filter((a) => !blocked.has(a.mal_id)));
      } else {
        const selected = quickCategories.find((c) => c.id === filterKey);
        const data = await getTopAnime(
          selected?.filterType || 'bypopularity',
          24,
          genreOverride || undefined
        );
        setResults(data.filter((a) => !blocked.has(a.mal_id)));
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Gagal memuat anime.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (searchQuery = query, genreOverride = selectedGenre) => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      loadExploreData(activeFilter, genreOverride);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const blocked = getBlockedAnimeIds();
      const res = await searchAnime(trimmed, 1, 24, genreOverride || undefined);
      setResults(res.data.filter((a) => !blocked.has(a.mal_id)));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Gagal mencari anime.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  // Debounced auto-search when typing
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      return;
    }
    const timer = setTimeout(() => {
      handleSearch(trimmed, selectedGenre);
    }, 450);

    return () => clearTimeout(timer);
  }, [query]);

  const handleGenreSelect = (genreId: string) => {
    const nextGenre = selectedGenre === genreId ? '' : genreId;
    setSelectedGenre(nextGenre);
    if (query.trim()) {
      handleSearch(query, nextGenre);
    } else {
      loadExploreData(activeFilter, nextGenre);
    }
  };

  useEffect(() => {
    const handleClickOutside = () => setOpenDropdownId(null);
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  const getCollectionItem = (mal_id: number) => {
    return collection.find((item) => item.mal_id === mal_id);
  };

  const formatStatusName = (status: WatchStatus) => {
    switch (status) {
      case 'watched':
        return 'Sudah Ditonton';
      case 'watching':
        return 'Sedang Ditonton';
      case 'plan_to_watch':
        return 'Wishlist';
    }
  };

  const blockedIdSet = getBlockedAnimeIds();
  const visibleResults = results.filter((a) => !blockedIdSet.has(a.mal_id));
  const visibleCurated = curatedAnime.filter((a) => !blockedIdSet.has(a.mal_id));

  const seasonLabel = seasonOptions.find((s) => s.id === selectedSeason)?.label || selectedSeason;
  const activeCategoryObj = quickCategories.find((c) => c.id === activeFilter);
  const currentHeading = query.trim()
    ? `Hasil Pencarian untuk "${query.trim()}"${selectedGenre ? ` · Genre ${selectedGenre}` : ''}`
    : activeFilter === 'seasonal'
    ? `Jadwal Anime ${seasonLabel} ${selectedYear}${selectedGenre ? ` · Genre ${selectedGenre}` : ''}`
    : `${activeCategoryObj?.heading || 'Rekomendasi Anime'}${selectedGenre ? ` · Genre ${selectedGenre}` : ''}`;

  return (
    <div className="space-y-6">
      {/* Search Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-slate-900/75 backdrop-blur-md border border-slate-800/80 p-6 sm:p-8 shadow-xl">
        <div className="relative z-10 max-w-4xl">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 mb-2">
            <span>Multi-Source Anime Database (MyAnimeList · AniList · Kitsu)</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Filter Aman (Bebas 18+, GL & BL)</span>
            </span>
          </div>

          <h1 className="font-['Outfit'] text-2xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight text-balance">
            Eksplor & Tambahkan Anime ke Koleksi
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-300 max-w-2xl">
            Cari judul anime favoritmu, jelajahi berdasarkan genre, baca sinopsis Bahasa Indonesia, dan susun tier list terbaikmu.
          </p>

          {/* Search Input Field */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSearch();
            }}
            className="mt-5 flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                ref={searchQueryInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari judul anime (contoh: Attack on Titan, Frieren, Solo Leveling, Naruto)..."
                className="w-full pl-12 pr-20 py-3.5 rounded-xl bg-slate-950/85 border border-slate-700/80 text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm sm:text-base shadow-inner transition-all"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    loadExploreData(activeFilter, selectedGenre);
                  }}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                >
                  Hapus
                </button>
              )}
            </div>
            <button
              id="btn-search-submit"
              type="submit"
              disabled={loading}
              className="px-6 py-3.5 rounded-xl font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Search className="w-5 h-5" />
              )}
              <span className="hidden sm:inline">Cari</span>
            </button>
          </form>

          {/* Popular Search Quick Suggestions */}
          <div className="mt-3.5 flex items-center gap-1.5 flex-wrap">
            <span className="text-xs text-slate-400 mr-1">Coba cari:</span>
            {popularSuggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => {
                  setQuery(suggestion);
                  handleSearch(suggestion, selectedGenre);
                }}
                className="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-950/75 hover:bg-indigo-600/20 text-slate-300 hover:text-indigo-300 border border-slate-800 hover:border-indigo-500/40 transition-colors cursor-pointer whitespace-nowrap"
              >
                {suggestion}
              </button>
            ))}
          </div>

          {/* Quick Category Filter Tabs */}
          <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1">
            {quickCategories.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeFilter === cat.id && !query.trim();
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setQuery('');
                    loadExploreData(
                      cat.id as 'popular' | 'airing' | 'upcoming' | 'top' | 'seasonal',
                      selectedGenre
                    );
                  }}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    isActive
                      ? 'bg-indigo-600 text-white border border-indigo-400/60 shadow-md shadow-indigo-600/25 font-semibold'
                      : 'bg-slate-950/70 text-slate-300 hover:text-white border border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          {/* Seasonal Lineup Picker */}
          {activeFilter === 'seasonal' && !query.trim() && (
            <div className="mt-3.5 p-3 rounded-xl bg-slate-950/70 border border-slate-800/90 flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-semibold text-slate-300 inline-flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-indigo-400" />
                <span>Pilih Musim & Tahun:</span>
              </span>

              <div className="flex items-center gap-1.5 flex-wrap">
                {seasonOptions.map((season) => (
                  <button
                    key={season.id}
                    type="button"
                    onClick={() => {
                      setSelectedSeason(season.id);
                      loadExploreData('seasonal', selectedGenre, season.id, selectedYear);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      selectedSeason === season.id
                        ? 'bg-indigo-600 text-white border border-indigo-400/60 font-semibold'
                        : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                    }`}
                  >
                    {season.label}
                  </button>
                ))}
              </div>

              <select
                aria-label="Pilih tahun rilis anime"
                value={selectedYear}
                onChange={(e) => {
                  const nextYear = Number(e.target.value);
                  setSelectedYear(nextYear);
                  loadExploreData('seasonal', selectedGenre, selectedSeason, nextYear);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              >
                {yearOptions.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Safe Genre Filter Bar */}
          <div className="mt-4 pt-4 border-t border-slate-800/80 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <Tags className="w-3.5 h-3.5 text-indigo-400" />
                <span>Filter Genre (Bebas 18+, GL & BL):</span>
              </div>
              {selectedGenre && (
                <button
                  type="button"
                  onClick={() => handleGenreSelect('')}
                  className="inline-flex items-center gap-1 text-xs text-rose-300 hover:text-rose-200 cursor-pointer whitespace-nowrap"
                >
                  <X className="w-3 h-3" />
                  <span>Reset Genre</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => handleGenreSelect('')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  selectedGenre === ''
                    ? 'bg-indigo-500/25 text-indigo-200 border border-indigo-400/50 font-semibold'
                    : 'bg-slate-950/60 text-slate-400 hover:text-slate-200 border border-slate-800/80'
                }`}
              >
                Semua Genre
              </button>
              {SAFE_ANIME_GENRES.map((genre) => {
                const isSelected = selectedGenre === genre.id;
                return (
                  <button
                    key={genre.id}
                    type="button"
                    onClick={() => handleGenreSelect(genre.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-indigo-600 text-white border border-indigo-400 shadow-sm font-semibold'
                        : 'bg-slate-950/60 text-slate-300 hover:text-white hover:bg-slate-800/80 border border-slate-800/80'
                    }`}
                  >
                    {genre.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Error Notice */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-950/60 backdrop-blur-md border border-rose-500/30 text-rose-200 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-rose-400" />
          <div className="text-sm">
            <p className="font-semibold text-rose-100">Gagal Memuat Anime</p>
            <p className="mt-0.5">{error}</p>
            <button
              type="button"
              onClick={() => handleSearch()}
              className="mt-2 text-xs font-semibold underline hover:text-white cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        </div>
      )}

      {/* Curated Admin Highlights */}
      {visibleCurated.length > 0 && !query.trim() && (
        <div className="space-y-3 bg-slate-900/70 backdrop-blur-sm border border-amber-500/25 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-300" />
              <h2 className="text-base sm:text-lg font-bold text-white font-['Outfit']">
                Pilihan Admin &amp; Rilis Mendatang
              </h2>
            </div>
            <span className="text-xs text-amber-300/90 font-medium tabular-nums">
              {visibleCurated.length} judul
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {visibleCurated.map((anime) => {
              const inCollection = getCollectionItem(anime.mal_id);
              const imageUrl =
                anime.images?.jpg?.large_image_url ||
                anime.images?.webp?.large_image_url ||
                anime.images?.jpg?.image_url ||
                '';

              return (
                <div
                  key={`curated-${anime.mal_id}`}
                  className="group flex flex-col rounded-xl bg-slate-950/85 border border-amber-500/25 hover:border-amber-400/60 overflow-hidden transition-all"
                >
                  <div
                    onClick={() => onOpenDetails(anime)}
                    className="relative aspect-[3/4] w-full bg-slate-900 cursor-pointer overflow-hidden"
                  >
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt={anime.title}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-950 flex items-center justify-center p-2 text-center">
                        <span className="text-xs font-semibold text-slate-300 line-clamp-3">
                          {anime.title}
                        </span>
                      </div>
                    )}
                    <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-amber-500/90 text-slate-950 text-[10px] font-bold">
                      Pilihan
                    </div>
                  </div>
                  <div className="p-2.5 flex flex-col gap-1.5 flex-1">
                    <h3
                      onClick={() => onOpenDetails(anime)}
                      className="text-xs font-bold text-white line-clamp-2 hover:text-amber-300 cursor-pointer"
                    >
                      {anime.title}
                    </h3>
                    <div className="text-[10px] text-slate-400 truncate">
                      {[anime.season ? anime.season.toUpperCase() : '', anime.year || '']
                        .filter(Boolean)
                        .join(' ')}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        inCollection
                          ? onOpenDetails(anime)
                          : onAddToCollection(anime, 'plan_to_watch')
                      }
                      className={`mt-auto w-full py-1 px-2 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                        inCollection
                          ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
                          : 'bg-amber-500/90 hover:bg-amber-400 text-slate-950'
                      }`}
                    >
                      {inCollection ? 'Lihat Detail' : '+ Wishlist'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Results Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/65 backdrop-blur-sm px-4 py-3 rounded-xl border border-slate-800/80">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-white font-['Outfit']">
            {currentHeading}
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 tabular-nums">
            Ditemukan {visibleResults.length} judul anime
          </p>
        </div>
      </div>

      {/* Loading Skeletons */}
      {loading && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {Array.from({ length: 12 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-xl bg-slate-900/80 border border-slate-800 p-2.5 animate-pulse flex flex-col space-y-2.5"
            >
              <div className="aspect-[3/4] w-full bg-slate-800 rounded-lg" />
              <div className="h-4 bg-slate-800 rounded w-3/4" />
              <div className="h-3 bg-slate-800/60 rounded w-1/2" />
              <div className="h-8 bg-slate-800 rounded w-full mt-auto" />
            </div>
          ))}
        </div>
      )}

      {/* Anime Cards Grid */}
      {!loading && visibleResults.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-4.5">
          {visibleResults.map((anime) => {
            const inCollection = getCollectionItem(anime.mal_id);
            const isDropdownOpen = openDropdownId === anime.mal_id;
            const imageUrl =
              anime.images?.jpg?.large_image_url ||
              anime.images?.webp?.large_image_url ||
              anime.images?.jpg?.image_url ||
              '';

            return (
              <div
                key={anime.mal_id}
                id={`anime-card-${anime.mal_id}`}
                className="group relative flex flex-col rounded-xl bg-slate-900/88 backdrop-blur-sm border border-slate-800/90 hover:border-indigo-500/50 hover:shadow-xl hover:shadow-indigo-500/10 transition-all duration-200 overflow-hidden"
              >
                {/* Poster Image Container */}
                <div
                  onClick={() => onOpenDetails(anime)}
                  className="relative aspect-[3/4.2] w-full overflow-hidden bg-slate-950 cursor-pointer"
                >
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt={anime.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-950 flex items-center justify-center p-3 text-center">
                      <span className="text-xs font-semibold text-slate-400 line-clamp-3">{anime.title}</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent opacity-80 group-hover:opacity-60 transition-opacity" />

                  {/* Top Badges */}
                  <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/85 backdrop-blur-md border border-amber-500/30 text-amber-300 text-xs font-bold shadow-md tabular-nums">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                      <span>{anime.score ? anime.score.toFixed(1) : 'N/A'}</span>
                    </div>

                    {anime.type && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-950/85 backdrop-blur-md border border-slate-700 text-[10px] font-semibold text-slate-300 uppercase">
                        {anime.type}
                      </span>
                    )}
                  </div>

                  {/* In-Collection Badge */}
                  {inCollection && (
                    <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-1">
                      <span className="px-2 py-1 rounded bg-indigo-600/90 backdrop-blur-sm text-white text-[11px] font-bold flex items-center gap-1 shadow-md">
                        <Check className="w-3 h-3 shrink-0" />
                        <span className="truncate">{formatStatusName(inCollection.status)}</span>
                      </span>
                      {inCollection.tier && inCollection.tier !== 'none' && (
                        <span className="px-1.5 py-1 rounded bg-rose-600 text-white font-extrabold text-[11px] shadow-md shrink-0">
                          Tier {inCollection.tier}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Card Content */}
                <div className="p-3 flex-1 flex flex-col justify-between">
                  <div>
                    <h3
                      onClick={() => onOpenDetails(anime)}
                      title={anime.title}
                      className="font-['Outfit'] font-bold text-sm text-white line-clamp-2 hover:text-indigo-400 cursor-pointer transition-colors"
                    >
                      {anime.title}
                    </h3>
                    {anime.title_english && anime.title_english.toLowerCase() !== anime.title.toLowerCase() && (
                      <p className="text-[11px] text-slate-400 truncate mt-0.5" title={anime.title_english}>
                        {anime.title_english}
                      </p>
                    )}

                    {/* Clean Unboxed Metadata */}
                    <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400 tabular-nums truncate">
                      {anime.year && <span>{anime.year}</span>}
                      {anime.year && anime.episodes && <span aria-hidden="true">·</span>}
                      {anime.episodes && <span>{anime.episodes} Ep</span>}
                      {(anime.year || anime.episodes) && anime.genres?.[0] && <span aria-hidden="true">·</span>}
                      {anime.genres && anime.genres[0] && (
                        <span className="truncate text-slate-400">{anime.genres[0].name}</span>
                      )}
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center gap-1.5 relative">
                    <button
                      type="button"
                      onClick={() => onOpenDetails(anime)}
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 transition-colors cursor-pointer"
                      title="Lihat Detail, Sinopsis ID & Review Saya"
                    >
                      <Info className="w-3.5 h-3.5" />
                    </button>

                    <div className="relative flex-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setOpenDropdownId(isDropdownOpen ? null : anime.mal_id)}
                        className={`w-full py-1.5 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-between gap-1 transition-all cursor-pointer ${
                          inCollection
                            ? 'bg-indigo-500/20 text-indigo-300 hover:bg-indigo-500/30 border border-indigo-500/40'
                            : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/20'
                        }`}
                      >
                        <span className="truncate">
                          {inCollection ? 'Ubah Status' : '+ Koleksi'}
                        </span>
                        <ChevronDown className="w-3.5 h-3.5 flex-shrink-0" />
                      </button>

                      {isDropdownOpen && (
                        <div className="absolute right-0 bottom-full mb-1 w-48 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl z-30 p-1.5 text-xs space-y-1">
                          <p className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            Pilih Status:
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              onAddToCollection(anime, 'watched');
                              setOpenDropdownId(null);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg text-slate-200 hover:bg-indigo-600 hover:text-white flex items-center justify-between transition-colors cursor-pointer"
                          >
                            <span>Sudah Ditonton</span>
                            {inCollection?.status === 'watched' && <Check className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onAddToCollection(anime, 'watching');
                              setOpenDropdownId(null);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg text-slate-200 hover:bg-indigo-600 hover:text-white flex items-center justify-between transition-colors cursor-pointer"
                          >
                            <span>Sedang Ditonton</span>
                            {inCollection?.status === 'watching' && <Check className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onAddToCollection(anime, 'plan_to_watch');
                              setOpenDropdownId(null);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg text-slate-200 hover:bg-indigo-600 hover:text-white flex items-center justify-between transition-colors cursor-pointer"
                          >
                            <span>Wishlist (Rencana)</span>
                            {inCollection?.status === 'plan_to_watch' && <Check className="w-3.5 h-3.5" />}
                          </button>

                          <div className="border-t border-slate-800 my-1" />
                          <button
                            type="button"
                            onClick={() => {
                              onOpenDetails(anime);
                              setOpenDropdownId(null);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg text-indigo-400 hover:bg-slate-800 text-[11px] font-medium cursor-pointer"
                          >
                            Detail, Sinopsis & Review →
                          </button>

                          {inCollection && onRemoveFromCollection && (
                            <button
                              type="button"
                              onClick={() => {
                                onRemoveFromCollection(anime.mal_id);
                                setOpenDropdownId(null);
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Hapus dari Koleksi</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Empty State */}
      {!loading && visibleResults.length === 0 && (
        <div className="text-center py-12 px-4 bg-slate-900/75 backdrop-blur-md rounded-2xl border border-slate-800/80 max-w-2xl mx-auto">
          <AlertCircle className="w-12 h-12 text-indigo-400 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-white">
            {query ? `Tidak menemukan anime untuk "${query}"` : 'Tidak ada anime yang ditemukan'}
          </h3>
          <p className="text-sm text-slate-400 mt-1 max-w-md mx-auto">
            Coba gunakan judul Bahasa Inggris atau Romaji, atau reset filter genre yang sedang aktif.
          </p>

          <div className="mt-4 flex flex-wrap justify-center gap-2 max-w-md mx-auto">
            {popularSuggestions.slice(0, 6).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setQuery(item);
                  handleSearch(item, selectedGenre);
                }}
                className="px-3 py-1.5 rounded-lg text-xs bg-slate-800 hover:bg-indigo-600 text-slate-300 hover:text-white border border-slate-700 transition-colors cursor-pointer"
              >
                {item}
              </button>
            ))}
          </div>

          <div className="mt-6">
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedGenre('');
                loadExploreData('popular', '');
              }}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-indigo-600/20 transition-all cursor-pointer"
            >
              Tampilkan Anime Populer
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState, useMemo } from 'react';
import { CollectionItem, WatchStatus, TierRank } from '../types';
import { AnimePoster } from './AnimePoster';
import { 
  BookmarkCheck, 
  Search, 
  Filter, 
  Trash2, 
  Star, 
  Play, 
  CheckCircle2, 
  Clock, 
  Plus, 
  Minus, 
  Trophy, 
  Edit3, 
  ExternalLink,
  ChevronDown,
  Sparkles,
  Layers,
  ArrowUpDown
} from 'lucide-react';

interface CollectionManagerProps {
  collection: CollectionItem[];
  onUpdateItem: (mal_id: number, updates: Partial<CollectionItem>) => void;
  onRemoveItem: (mal_id: number) => void;
  onOpenDetails: (anime: any) => void;
  onNavigateToSearch: () => void;
}

export const CollectionManager: React.FC<CollectionManagerProps> = ({
  collection,
  onUpdateItem,
  onRemoveItem,
  onOpenDetails,
  onNavigateToSearch,
}) => {
  const [selectedStatus, setSelectedStatus] = useState<WatchStatus | 'all'>('all');
  const [searchFilter, setSearchFilter] = useState('');
  const [selectedTier, setSelectedTier] = useState<TierRank | 'all'>('all');
  const [selectedGenre, setSelectedGenre] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'date_desc' | 'score_desc' | 'user_rating_desc' | 'title_asc'>('date_desc');
  const [itemToDelete, setItemToDelete] = useState<CollectionItem | null>(null);

  // Compute available genres
  const allGenres = useMemo(() => {
    const set = new Set<string>();
    collection.forEach((item) => {
      item.genres?.forEach((g) => set.add(g));
    });
    return Array.from(set).sort();
  }, [collection]);

  // Status counts
  const counts = useMemo(() => {
    return {
      all: collection.length,
      watched: collection.filter((i) => i.status === 'watched').length,
      watching: collection.filter((i) => i.status === 'watching').length,
      plan_to_watch: collection.filter((i) => i.status === 'plan_to_watch').length,
    };
  }, [collection]);

  // Filtered & Sorted items
  const filteredItems = useMemo(() => {
    return collection
      .filter((item) => {
        // Status match
        if (selectedStatus !== 'all' && item.status !== selectedStatus) return false;
        // Tier match
        if (selectedTier !== 'all' && item.tier !== selectedTier) return false;
        // Genre match
        if (selectedGenre !== 'all' && !item.genres.includes(selectedGenre)) return false;
        // Search text match
        if (searchFilter.trim()) {
          const q = searchFilter.toLowerCase();
          const matchTitle = item.title.toLowerCase().includes(q);
          const matchEn = item.title_english?.toLowerCase().includes(q);
          const matchGenre = item.genres.some((g) => g.toLowerCase().includes(q));
          if (!matchTitle && !matchEn && !matchGenre) return false;
        }
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'score_desc':
            return (b.score || 0) - (a.score || 0);
          case 'user_rating_desc':
            return (b.user_rating || 0) - (a.user_rating || 0);
          case 'title_asc':
            return a.title.localeCompare(b.title);
          case 'date_desc':
          default:
            return b.updated_at - a.updated_at;
        }
      });
  }, [collection, selectedStatus, selectedTier, selectedGenre, searchFilter, sortBy]);

  const tierColors: Record<TierRank, { bg: string; text: string; border: string }> = {
    S: { bg: 'bg-rose-500/20', text: 'text-rose-400', border: 'border-rose-500/40' },
    A: { bg: 'bg-amber-500/20', text: 'text-amber-400', border: 'border-amber-500/40' },
    B: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', border: 'border-emerald-500/40' },
    C: { bg: 'bg-sky-500/20', text: 'text-sky-400', border: 'border-sky-500/40' },
    D: { bg: 'bg-purple-500/20', text: 'text-purple-400', border: 'border-purple-500/40' },
    none: { bg: 'bg-slate-800', text: 'text-slate-400', border: 'border-slate-700' },
  };

  const handleEpisodeChange = (item: CollectionItem, delta: number) => {
    const current = item.episodes_watched || 0;
    const max = item.total_episodes || 9999;
    const next = Math.max(0, Math.min(max, current + delta));
    const updates: Partial<CollectionItem> = {
      episodes_watched: next,
    };
    // If watched all episodes, suggest or auto switch to watched
    if (item.total_episodes && next === item.total_episodes && item.status === 'watching') {
      updates.status = 'watched';
    }
    onUpdateItem(item.mal_id, updates);
  };

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-slate-900/60 p-5 rounded-2xl border border-slate-800">
        <div>
          <h1 className="font-['Outfit'] text-2xl sm:text-3xl font-bold text-white flex items-center gap-2">
            <BookmarkCheck className="w-7 h-7 text-indigo-400" />
            <span>Koleksi Anime Saya</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Total {counts.all} anime tersimpan di browser Anda (localStorage).
          </p>
        </div>

        <button
          onClick={onNavigateToSearch}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition-all text-sm self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Anime Lainnya</span>
        </button>
      </div>

      {/* Primary Status Tabs (Sudah Ditonton / Sedang Ditonton / Wishlist) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
        <button
          onClick={() => setSelectedStatus('all')}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            selectedStatus === 'all'
              ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-md shadow-indigo-500/10'
              : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider">Semua</span>
            <Layers className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="text-2xl font-bold text-white font-['Outfit'] mt-1">{counts.all}</p>
        </button>

        <button
          onClick={() => setSelectedStatus('watched')}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            selectedStatus === 'watched'
              ? 'bg-emerald-600/20 border-emerald-500 text-white shadow-md shadow-emerald-500/10'
              : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
              Sudah Ditonton
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-white font-['Outfit'] mt-1">{counts.watched}</p>
        </button>

        <button
          onClick={() => setSelectedStatus('watching')}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            selectedStatus === 'watching'
              ? 'bg-sky-600/20 border-sky-500 text-white shadow-md shadow-sky-500/10'
              : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-sky-300">
              Sedang Ditonton
            </span>
            <Play className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl font-bold text-white font-['Outfit'] mt-1">{counts.watching}</p>
        </button>

        <button
          onClick={() => setSelectedStatus('plan_to_watch')}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            selectedStatus === 'plan_to_watch'
              ? 'bg-amber-600/20 border-amber-500 text-white shadow-md shadow-amber-500/10'
              : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-amber-300">
              Wishlist
            </span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-white font-['Outfit'] mt-1">{counts.plan_to_watch}</p>
        </button>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="bg-slate-900/90 p-4 rounded-xl border border-slate-800/90 flex flex-col md:flex-row items-center gap-3 justify-between">
        {/* Search inside collection */}
        <div className="relative w-full md:w-72">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder="Cari dalam koleksi..."
            className="w-full pl-9 pr-4 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Dropdown Filters */}
        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          {/* Tier Filter */}
          <div className="flex items-center gap-1 bg-slate-950 px-2.5 py-1.5 rounded-lg border border-slate-700 text-xs">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-slate-400">Tier:</span>
            <select
              value={selectedTier}
              onChange={(e) => setSelectedTier(e.target.value as any)}
              className="bg-transparent text-white font-medium focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-slate-900 text-white">Semua Tier</option>
              <option value="S" className="bg-slate-900 text-rose-400">Tier S</option>
              <option value="A" className="bg-slate-900 text-amber-400">Tier A</option>
              <option value="B" className="bg-slate-900 text-emerald-400">Tier B</option>
              <option value="C" className="bg-slate-900 text-sky-400">Tier C</option>
              <option value="D" className="bg-slate-900 text-purple-400">Tier D</option>
              <option value="none" className="bg-slate-900 text-slate-400">Belum Ada Tier</option>
            </select>
          </div>

          {/* Genre Filter */}
          {allGenres.length > 0 && (
            <div className="flex items-center gap-1 bg-slate-950 px-2.5 py-1.5 rounded-lg border border-slate-700 text-xs">
              <Filter className="w-3.5 h-3.5 text-indigo-400" />
              <select
                value={selectedGenre}
                onChange={(e) => setSelectedGenre(e.target.value)}
                className="bg-transparent text-white font-medium focus:outline-none cursor-pointer max-w-[120px]"
              >
                <option value="all" className="bg-slate-900 text-white">Semua Genre</option>
                {allGenres.map((g) => (
                  <option key={g} value={g} className="bg-slate-900 text-white">
                    {g}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Sort By */}
          <div className="flex items-center gap-1 bg-slate-950 px-2.5 py-1.5 rounded-lg border border-slate-700 text-xs">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-transparent text-white font-medium focus:outline-none cursor-pointer"
            >
              <option value="date_desc" className="bg-slate-900 text-white">Terbaru</option>
              <option value="score_desc" className="bg-slate-900 text-white">Skor MAL</option>
              <option value="user_rating_desc" className="bg-slate-900 text-white">Rating Saya</option>
              <option value="title_asc" className="bg-slate-900 text-white">Judul (A-Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Collection Grid */}
      {filteredItems.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredItems.map((item) => {
            const tierStyle = tierColors[item.tier || 'none'];

            return (
              <div
                key={item.mal_id}
                id={`collection-item-${item.mal_id}`}
                className="group relative flex flex-col rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-indigo-500/50 hover:shadow-xl transition-all duration-200 overflow-hidden"
              >
                {/* Top Image Banner with Quick Badges */}
                <div 
                  onClick={() => onOpenDetails(item)}
                  className="relative aspect-[16/10] w-full overflow-hidden bg-slate-950 cursor-pointer"
                >
                  <AnimePoster
                    src={item.image_url}
                    alt={item.title}
                    title={item.title}
                    malId={item.mal_id}
                    onResolvedUrl={(newUrl) => onUpdateItem(item.mal_id, { image_url: newUrl })}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />

                  {/* Status Tag */}
                  <div className="absolute top-2 left-2 flex items-center gap-1.5">
                    {item.status === 'watched' && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-600/90 text-white text-[11px] font-bold flex items-center gap-1 shadow-md">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Selesai</span>
                      </span>
                    )}
                    {item.status === 'watching' && (
                      <span className="px-2 py-0.5 rounded-md bg-sky-600/90 text-white text-[11px] font-bold flex items-center gap-1 shadow-md">
                        <Play className="w-3 h-3" />
                        <span>Nonton</span>
                      </span>
                    )}
                    {item.status === 'plan_to_watch' && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-600/90 text-white text-[11px] font-bold flex items-center gap-1 shadow-md">
                        <Clock className="w-3 h-3" />
                        <span>Wishlist</span>
                      </span>
                    )}
                  </div>

                  {/* Tier Badge */}
                  <div className="absolute top-2 right-2">
                    <span
                      className={`px-2 py-0.5 rounded-md font-extrabold text-xs border shadow-md ${tierStyle.bg} ${tierStyle.text} ${tierStyle.border}`}
                    >
                      {item.tier !== 'none' ? `Tier ${item.tier}` : 'No Tier'}
                    </span>
                  </div>

                  {/* Score Info on Banner Bottom */}
                  <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-950/80 text-amber-300 font-bold border border-amber-500/20">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                      <span>MAL: {item.score ? item.score.toFixed(1) : '-'}</span>
                    </div>

                    {item.user_rating && (
                      <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-950/90 text-indigo-300 font-bold border border-indigo-500/30">
                        <Sparkles className="w-3 h-3 text-indigo-400" />
                        <span>Saya: {item.user_rating}/10</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Content & Interactive Controls */}
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <h3
                      onClick={() => onOpenDetails(item)}
                      title={item.title}
                      className="font-['Outfit'] font-bold text-base text-white line-clamp-1 hover:text-indigo-400 cursor-pointer transition-colors"
                    >
                      {item.title}
                    </h3>
                    {item.title_english && item.title_english !== item.title && (
                      <p className="text-xs text-slate-400 line-clamp-1">{item.title_english}</p>
                    )}

                    {/* Genres */}
                    <div className="mt-2 flex flex-wrap gap-1">
                      {item.genres.slice(0, 3).map((g) => (
                        <span
                          key={g}
                          className="px-1.5 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300 border border-slate-700/60"
                        >
                          {g}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Episode Progress Tracker */}
                  <div className="pt-2 border-t border-slate-800/80">
                    <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                      <span>Progres Episode:</span>
                      <span className="font-semibold text-white">
                        {item.episodes_watched || 0} / {item.total_episodes || '?'} Ep
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 rounded-full transition-all duration-300"
                          style={{
                            width: item.total_episodes
                              ? `${Math.min(100, ((item.episodes_watched || 0) / item.total_episodes) * 100)}%`
                              : item.episodes_watched ? '50%' : '0%',
                          }}
                        />
                      </div>
                      <button
                        onClick={() => handleEpisodeChange(item, -1)}
                        className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center text-xs"
                        title="Kurangi 1 Episode"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => handleEpisodeChange(item, 1)}
                        className="w-6 h-6 rounded bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center text-xs font-bold"
                        title="Tambah 1 Episode"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Tier & Status Selector Controls */}
                  <div className="pt-2 border-t border-slate-800/80 space-y-2">
                    {/* Status Dropdown */}
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-400 font-medium">Status:</span>
                      <select
                        value={item.status}
                        onChange={(e) =>
                          onUpdateItem(item.mal_id, { status: e.target.value as WatchStatus })
                        }
                        className="bg-slate-950 text-slate-200 border border-slate-700 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium cursor-pointer"
                      >
                        <option value="watched" className="bg-slate-900 text-emerald-400">✓ Sudah Ditonton</option>
                        <option value="watching" className="bg-slate-900 text-sky-400">▶ Sedang Ditonton</option>
                        <option value="plan_to_watch" className="bg-slate-900 text-amber-400">★ Wishlist</option>
                      </select>
                    </div>

                    {/* Tier Selector Buttons */}
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs text-slate-400 font-medium">Tier:</span>
                      <div className="flex items-center gap-1">
                        {(['S', 'A', 'B', 'C', 'D'] as TierRank[]).map((t) => {
                          const isSelected = item.tier === t;
                          return (
                            <button
                              key={t}
                              onClick={() =>
                                onUpdateItem(item.mal_id, { tier: isSelected ? 'none' : t })
                              }
                              className={`w-6 h-6 rounded text-[11px] font-extrabold transition-all ${
                                isSelected
                                  ? t === 'S'
                                    ? 'bg-rose-600 text-white ring-2 ring-rose-400 scale-110'
                                    : t === 'A'
                                    ? 'bg-amber-600 text-white ring-2 ring-amber-400 scale-110'
                                    : t === 'B'
                                    ? 'bg-emerald-600 text-white ring-2 ring-emerald-400 scale-110'
                                    : t === 'C'
                                    ? 'bg-sky-600 text-white ring-2 ring-sky-400 scale-110'
                                    : 'bg-purple-600 text-white ring-2 ring-purple-400 scale-110'
                                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
                              }`}
                            >
                              {t}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Notes snippet (if any) */}
                  {item.user_notes && (
                    <div className="p-2 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-slate-300 italic line-clamp-2">
                      "{item.user_notes}"
                    </div>
                  )}

                  {/* Bottom Action Footer */}
                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                    <button
                      onClick={() => onOpenDetails(item)}
                      className="text-xs text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Edit & Catatan</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setItemToDelete(item);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      title="Hapus dari Koleksi"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Empty State */
        <div className="text-center py-16 px-4 bg-slate-900/50 rounded-2xl border border-slate-800/80">
          <BookmarkCheck className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-white">Tidak ada anime pada filter ini</h3>
          <p className="text-sm text-slate-400 mt-1 max-w-md mx-auto">
            {collection.length === 0
              ? 'Koleksi Anda masih kosong. Cari anime kesukaan Anda dan tambahkan sekarang!'
              : 'Tidak ditemukan anime yang cocok dengan filter status atau pencarian ini.'}
          </p>
          <button
            onClick={onNavigateToSearch}
            className="mt-5 px-5 py-2.5 rounded-xl font-semibold bg-indigo-600 hover:bg-indigo-500 text-white text-sm inline-flex items-center gap-2 shadow-lg shadow-indigo-600/30 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Cari & Tambah Anime</span>
          </button>
        </div>
      )}

      {/* In-App Delete Confirmation Modal */}
      {itemToDelete && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in"
          onClick={() => setItemToDelete(null)}
        >
          <div 
            className="bg-slate-900 border border-slate-700/90 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex-shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-['Outfit'] font-bold text-lg text-white">
                  Hapus dari Koleksi?
                </h3>
                <p className="text-sm text-slate-300 mt-1">
                  Apakah Anda yakin ingin menghapus anime ini dari koleksi?
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 bg-slate-950/60 rounded-xl border border-slate-800">
              <AnimePoster
                src={itemToDelete.image_url}
                alt={itemToDelete.title}
                title={itemToDelete.title}
                malId={itemToDelete.mal_id}
                className="w-12 h-16 object-cover rounded-lg flex-shrink-0 border border-slate-700"
              />
              <div className="min-w-0 text-xs text-slate-400 space-y-1">
                <p className="font-semibold text-white truncate text-sm">{itemToDelete.title}</p>
                <p>Status: <span className="text-indigo-300 font-medium">
                  {itemToDelete.status === 'watched' ? 'Sudah Ditonton' : itemToDelete.status === 'watching' ? 'Sedang Ditonton' : 'Wishlist'}
                </span></p>
                {itemToDelete.tier !== 'none' && (
                  <p>Tier List: <span className="text-amber-300 font-bold">Tier {itemToDelete.tier}</span></p>
                )}
              </div>
            </div>

            <p className="text-xs text-rose-300/90 bg-rose-950/30 p-2.5 rounded-lg border border-rose-900/40">
              Data progres episode, catatan review, dan posisinya di papan Tier List juga akan ikut dihapus.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setItemToDelete(null)}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onRemoveItem(itemToDelete.mal_id);
                  setItemToDelete(null);
                }}
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/30 transition-all cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Ya, Hapus Anime</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

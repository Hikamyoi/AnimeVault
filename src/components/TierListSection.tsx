import React, { useState } from 'react';
import { CollectionItem, TierRank, WatchStatus } from '../types';
import { AnimePoster } from './AnimePoster';
import confetti from 'canvas-confetti';
import { 
  Trophy, 
  Sparkles, 
  RotateCcw, 
  Share2, 
  Plus, 
  Search, 
  CheckCircle2, 
  Play, 
  Clock, 
  Trash2, 
  ChevronRight,
  Copy,
  Check,
  SlidersHorizontal,
  Info
} from 'lucide-react';

interface TierListSectionProps {
  collection: CollectionItem[];
  onUpdateTier: (mal_id: number, tier: TierRank) => void;
  onOpenDetails: (anime: any) => void;
  onNavigateToSearch: () => void;
}

interface TierDefinition {
  id: TierRank;
  name: string;
  subtitle: string;
  badgeBg: string;
  badgeText: string;
  rowBg: string;
  border: string;
}

const TIERS: TierDefinition[] = [
  {
    id: 'S',
    name: 'S',
    subtitle: 'Masterpiece / Wajib Tonton',
    badgeBg: 'bg-gradient-to-br from-rose-600 to-red-700',
    badgeText: 'text-white',
    rowBg: 'bg-rose-950/20',
    border: 'border-rose-500/30',
  },
  {
    id: 'A',
    name: 'A',
    subtitle: 'Sangat Bagus / Luar Biasa',
    badgeBg: 'bg-gradient-to-br from-amber-500 to-orange-600',
    badgeText: 'text-white',
    rowBg: 'bg-amber-950/20',
    border: 'border-amber-500/30',
  },
  {
    id: 'B',
    name: 'B',
    subtitle: 'Bagus & Sangat Rekomendasi',
    badgeBg: 'bg-gradient-to-br from-emerald-500 to-teal-700',
    badgeText: 'text-white',
    rowBg: 'bg-emerald-950/20',
    border: 'border-emerald-500/30',
  },
  {
    id: 'C',
    name: 'C',
    subtitle: 'Biasa Saja / Menghibur',
    badgeBg: 'bg-gradient-to-br from-sky-500 to-blue-700',
    badgeText: 'text-white',
    rowBg: 'bg-sky-950/20',
    border: 'border-sky-500/30',
  },
  {
    id: 'D',
    name: 'D',
    subtitle: 'Kurang Menarik / Drop',
    badgeBg: 'bg-gradient-to-br from-purple-600 to-slate-700',
    badgeText: 'text-white',
    rowBg: 'bg-purple-950/20',
    border: 'border-purple-500/30',
  },
];

export const TierListSection: React.FC<TierListSectionProps> = ({
  collection,
  onUpdateTier,
  onOpenDetails,
  onNavigateToSearch,
}) => {
  const [draggedAnimeId, setDraggedAnimeId] = useState<number | null>(null);
  const [dragOverTier, setDragOverTier] = useState<TierRank | null>(null);
  const [poolSearch, setPoolSearch] = useState('');
  const [poolStatusFilter, setPoolStatusFilter] = useState<WatchStatus | 'all'>('all');
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Group anime by tier
  const tierMap: Record<TierRank, CollectionItem[]> = {
    S: collection.filter((i) => i.tier === 'S'),
    A: collection.filter((i) => i.tier === 'A'),
    B: collection.filter((i) => i.tier === 'B'),
    C: collection.filter((i) => i.tier === 'C'),
    D: collection.filter((i) => i.tier === 'D'),
    none: collection.filter((i) => !i.tier || i.tier === 'none'),
  };

  // Filter unranked pool
  const unrankedPool = tierMap.none.filter((item) => {
    if (poolStatusFilter !== 'all' && item.status !== poolStatusFilter) return false;
    if (poolSearch.trim()) {
      const q = poolSearch.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.title_english?.toLowerCase().includes(q) ||
        item.genres.some((g) => g.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const handleDragStart = (e: React.DragEvent, id: number) => {
    setDraggedAnimeId(id);
    e.dataTransfer.setData('text/plain', id.toString());
  };

  const handleDragOver = (e: React.DragEvent, tier: TierRank) => {
    e.preventDefault();
    setDragOverTier(tier);
  };

  const handleDrop = (e: React.DragEvent, tier: TierRank) => {
    e.preventDefault();
    setDragOverTier(null);
    const id = draggedAnimeId || Number(e.dataTransfer.getData('text/plain'));
    if (id) {
      assignTier(id, tier);
    }
    setDraggedAnimeId(null);
  };

  const assignTier = (mal_id: number, tier: TierRank) => {
    onUpdateTier(mal_id, tier);
    if (tier === 'S') {
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.6 },
        });
      } catch (err) {
        // Safe fallback
      }
    }
  };

  const handleCopySummary = () => {
    let text = '🏆 *TIER LIST ANIME SAYA*\n\n';
    TIERS.forEach((tier) => {
      const items = tierMap[tier.id];
      text += `👑 **TIER ${tier.name}** (${items.length} Anime):\n`;
      if (items.length > 0) {
        items.forEach((item) => {
          text += ` • ${item.title} (MAL: ${item.score || '-'}, Rating: ${item.user_rating || '-'}★)\n`;
        });
      } else {
        text += ' • (Kosong)\n';
      }
      text += '\n';
    });

    navigator.clipboard.writeText(text).then(() => {
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2500);
    });
  };

  const handleResetAllTiers = () => {
    collection.forEach((item) => {
      if (item.tier && item.tier !== 'none') {
        onUpdateTier(item.mal_id, 'none');
      }
    });
    setShowResetConfirm(false);
  };

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-gradient-to-r from-slate-900 via-purple-950/40 to-slate-900 p-6 rounded-2xl border border-slate-800">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold mb-2">
            <Trophy className="w-3.5 h-3.5" />
            <span>Peringkat Anime Pribadi</span>
          </div>
          <h1 className="font-['Outfit'] text-2xl sm:text-3xl font-extrabold text-white">
            Papan Tier List Anime (S / A / B / C / D)
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Tarik & lepas (drag and drop) atau klik tombol tier pada anime untuk menyusun ranking favoritmu.
          </p>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2 self-start md:self-auto">
          <button
            onClick={handleCopySummary}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all"
            title="Salin ringkasan teks Tier List"
          >
            {copiedSummary ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copiedSummary ? 'Tersalin!' : 'Salin Teks'}</span>
          </button>

          {!showResetConfirm ? (
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium bg-slate-800/80 hover:bg-rose-950/50 text-slate-300 hover:text-rose-300 border border-slate-700/80 hover:border-rose-500/40 transition-all cursor-pointer"
              title="Kembalikan semua anime ke Unranked"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Tier</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 bg-slate-900 border border-rose-500/40 p-1.5 rounded-xl animate-in fade-in">
              <span className="text-xs text-rose-300 font-medium pl-1">Reset semua?</span>
              <button
                type="button"
                onClick={handleResetAllTiers}
                className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
              >
                Ya
              </button>
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-2 py-1 rounded-lg text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
              >
                Batal
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Tier Board */}
      <div 
        id="tier-list-board"
        className="rounded-2xl border border-slate-800/90 bg-slate-950 overflow-hidden shadow-2xl space-y-1 p-2"
      >
        {TIERS.map((tier) => {
          const items = tierMap[tier.id];
          const isOver = dragOverTier === tier.id;

          return (
            <div
              key={tier.id}
              onDragOver={(e) => handleDragOver(e, tier.id)}
              onDragLeave={() => setDragOverTier(null)}
              onDrop={(e) => handleDrop(e, tier.id)}
              className={`flex flex-col sm:flex-row items-stretch rounded-xl border transition-all duration-200 min-h-[120px] ${
                tier.rowBg
              } ${tier.border} ${
                isOver ? 'ring-2 ring-indigo-400 bg-indigo-950/40 scale-[1.005]' : ''
              }`}
            >
              {/* Tier Left Label */}
              <div
                className={`w-full sm:w-28 md:w-32 flex-shrink-0 flex flex-col items-center justify-center p-3 sm:p-4 font-['Outfit'] select-none rounded-t-xl sm:rounded-t-none sm:rounded-l-xl ${tier.badgeBg} ${tier.badgeText} shadow-lg`}
              >
                <span className="text-3xl sm:text-4xl font-black tracking-tight">{tier.name}</span>
                <span className="text-[10px] sm:text-[11px] font-semibold text-center opacity-90 leading-tight mt-1">
                  {tier.subtitle}
                </span>
                <span className="mt-1 px-2 py-0.5 rounded-full bg-black/30 text-[10px] font-bold">
                  {items.length} Anime
                </span>
              </div>

              {/* Tier Anime Items Pool */}
              <div className="flex-1 p-3 sm:p-4 flex flex-wrap items-center gap-2.5 sm:gap-3 min-h-[90px]">
                {items.length > 0 ? (
                  items.map((item) => (
                    <div
                      key={item.mal_id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, item.mal_id)}
                      className="group relative w-20 sm:w-24 md:w-28 rounded-xl overflow-hidden bg-slate-900 border border-slate-700/80 shadow-md hover:shadow-xl hover:border-indigo-400 hover:scale-105 transition-all duration-200 cursor-grab active:cursor-grabbing flex flex-col"
                    >
                      {/* Image & Overlay */}
                      <div 
                        onClick={() => onOpenDetails(item)}
                        className="aspect-[3/4] w-full relative overflow-hidden bg-slate-950"
                      >
                        <AnimePoster
                          src={item.image_url}
                          alt={item.title}
                          title={item.title}
                          malId={item.mal_id}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent opacity-90" />
                        
                        {/* Score Tag */}
                        <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-slate-950/80 text-[10px] font-bold text-amber-300">
                          ★ {item.score ? item.score.toFixed(1) : '-'}
                        </div>

                        {/* Title Overlay */}
                        <div className="absolute bottom-1 left-1 right-1">
                          <p className="text-[10px] sm:text-[11px] font-bold text-white leading-tight line-clamp-2">
                            {item.title}
                          </p>
                        </div>
                      </div>

                      {/* Quick Move / Remove Actions on Hover */}
                      <div className="p-1 bg-slate-900 border-t border-slate-800 flex items-center justify-between gap-0.5">
                        <select
                          value={item.tier}
                          onChange={(e) => assignTier(item.mal_id, e.target.value as TierRank)}
                          className="w-full text-[10px] font-bold bg-slate-950 text-slate-300 border border-slate-700 rounded px-1 py-0.5 focus:outline-none cursor-pointer"
                        >
                          <option value="S">Tier S</option>
                          <option value="A">Tier A</option>
                          <option value="B">Tier B</option>
                          <option value="C">Tier C</option>
                          <option value="D">Tier D</option>
                          <option value="none">Hapus</option>
                        </select>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="w-full text-center py-4 text-xs text-slate-400 italic">
                    Tarik anime ke sini atau pilih tier dari koleksi
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Unranked Pool Section */}
      <div 
        onDragOver={(e) => handleDragOver(e, 'none')}
        onDrop={(e) => handleDrop(e, 'none')}
        className={`bg-slate-900/90 rounded-2xl border border-slate-800 p-5 space-y-4 ${
          dragOverTier === 'none' ? 'ring-2 ring-indigo-500 bg-slate-900' : ''
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="font-['Outfit'] text-lg font-bold text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-400" />
              <span>Anime Koleksi Belum Ditentukan Tier ({tierMap.none.length})</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Klik tombol tier (S/A/B/C/D) pada anime di bawah untuk langsung memindahkannya ke papan.
            </p>
          </div>

          {/* Unranked Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative w-44 sm:w-56">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={poolSearch}
                onChange={(e) => setPoolSearch(e.target.value)}
                placeholder="Cari unranked..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <select
              value={poolStatusFilter}
              onChange={(e) => setPoolStatusFilter(e.target.value as any)}
              className="bg-slate-950 text-slate-300 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none cursor-pointer"
            >
              <option value="all">Semua Status</option>
              <option value="watched">Sudah Ditonton</option>
              <option value="watching">Sedang Ditonton</option>
              <option value="plan_to_watch">Wishlist</option>
            </select>
          </div>
        </div>

        {/* Unranked Items Grid */}
        {unrankedPool.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 pt-2">
            {unrankedPool.map((item) => (
              <div
                key={item.mal_id}
                draggable
                onDragStart={(e) => handleDragStart(e, item.mal_id)}
                className="group relative rounded-xl bg-slate-950 border border-slate-800 hover:border-indigo-500/60 p-2 flex flex-col justify-between space-y-2 cursor-grab active:cursor-grabbing hover:shadow-lg transition-all"
              >
                <div 
                  onClick={() => onOpenDetails(item)}
                  className="relative aspect-[3/4] w-full rounded-lg overflow-hidden bg-slate-900 cursor-pointer"
                >
                  <AnimePoster
                    src={item.image_url}
                    alt={item.title}
                    title={item.title}
                    malId={item.mal_id}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent" />
                  
                  {/* Status Indicator */}
                  <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-slate-950/80 text-[9px] font-bold text-slate-300">
                    {item.status === 'watched' ? 'Selesai' : item.status === 'watching' ? 'Nonton' : 'Wishlist'}
                  </span>
                  
                  <div className="absolute bottom-1 left-1 right-1">
                    <p className="text-[11px] font-bold text-white line-clamp-2 leading-tight">
                      {item.title}
                    </p>
                  </div>
                </div>

                {/* Direct Tier Assignment Buttons */}
                <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-800">
                  <span className="text-[10px] text-slate-400 font-medium">Tier:</span>
                  <div className="flex items-center gap-1">
                    {(['S', 'A', 'B', 'C', 'D'] as TierRank[]).map((t) => (
                      <button
                        key={t}
                        onClick={() => assignTier(item.mal_id, t)}
                        className={`w-5 h-5 rounded text-[10px] font-black transition-all ${
                          t === 'S'
                            ? 'bg-rose-600/80 hover:bg-rose-500 text-white'
                            : t === 'A'
                            ? 'bg-amber-600/80 hover:bg-amber-500 text-white'
                            : t === 'B'
                            ? 'bg-emerald-600/80 hover:bg-emerald-500 text-white'
                            : t === 'C'
                            ? 'bg-sky-600/80 hover:bg-sky-500 text-white'
                            : 'bg-purple-600/80 hover:bg-purple-500 text-white'
                        }`}
                        title={`Masukkan ke Tier ${t}`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-slate-400 text-sm">
            {collection.length === 0 ? (
              <div className="space-y-2">
                <p>Belum ada anime di koleksi Anda.</p>
                <button
                  onClick={onNavigateToSearch}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg"
                >
                  Cari & Tambahkan Anime Sekarang
                </button>
              </div>
            ) : (
              <p>Semua anime dalam koleksi Anda sudah memiliki Tier!</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

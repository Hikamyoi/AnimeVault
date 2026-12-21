import React, { useState, useMemo } from 'react';
import { CollectionItem } from '../types';
import { exportCollectionToJSON, parseImportJSON } from '../utils/storage';
import { 
  BarChart3, 
  Download, 
  Upload, 
  Copy, 
  Check, 
  Layers, 
  Trophy, 
  Clock, 
  Star, 
  Film, 
  CheckCircle2, 
  AlertCircle,
  X
} from 'lucide-react';

interface StatsBackupModalProps {
  collection: CollectionItem[];
  onImportCollection: (items: CollectionItem[]) => void;
  onClose: () => void;
}

export const StatsBackupModal: React.FC<StatsBackupModalProps> = ({
  collection,
  onImportCollection,
  onClose,
}) => {
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [copiedJSON, setCopiedJSON] = useState(false);
  const [importSuccess, setImportSuccess] = useState(false);

  // Compute stats
  const stats = useMemo(() => {
    const total = collection.length;
    const watched = collection.filter((i) => i.status === 'watched').length;
    const watching = collection.filter((i) => i.status === 'watching').length;
    const planToWatch = collection.filter((i) => i.status === 'plan_to_watch').length;

    const tierCounts = {
      S: collection.filter((i) => i.tier === 'S').length,
      A: collection.filter((i) => i.tier === 'A').length,
      B: collection.filter((i) => i.tier === 'B').length,
      C: collection.filter((i) => i.tier === 'C').length,
      D: collection.filter((i) => i.tier === 'D').length,
    };

    // Calculate total episodes watched
    let totalEpisodes = 0;
    collection.forEach((item) => {
      if (item.status === 'watched') {
        totalEpisodes += item.total_episodes || item.episodes_watched || 12;
      } else {
        totalEpisodes += item.episodes_watched || 0;
      }
    });

    // Estimated watch time in hours (~24 mins per episode)
    const estimatedHours = Math.round((totalEpisodes * 24) / 60);
    const estimatedDays = (estimatedHours / 24).toFixed(1);

    // Genre distribution
    const genreMap: Record<string, number> = {};
    collection.forEach((item) => {
      item.genres?.forEach((g) => {
        genreMap[g] = (genreMap[g] || 0) + 1;
      });
    });

    const topGenres = Object.entries(genreMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    // Average user rating
    const ratedItems = collection.filter((i) => i.user_rating && i.user_rating > 0);
    const avgRating = ratedItems.length
      ? (
          ratedItems.reduce((sum, i) => sum + (i.user_rating || 0), 0) /
          ratedItems.length
        ).toFixed(1)
      : '-';

    return {
      total,
      watched,
      watching,
      planToWatch,
      tierCounts,
      totalEpisodes,
      estimatedHours,
      estimatedDays,
      topGenres,
      avgRating,
      ratedCount: ratedItems.length,
    };
  }, [collection]);

  const handleDownloadJSON = () => {
    const jsonStr = exportCollectionToJSON(collection);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `koleksi-anime-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyJSON = () => {
    const jsonStr = exportCollectionToJSON(collection);
    navigator.clipboard.writeText(jsonStr).then(() => {
      setCopiedJSON(true);
      setTimeout(() => setCopiedJSON(false), 2000);
    });
  };

  const handleImportSubmit = () => {
    setImportError(null);
    if (!importText.trim()) {
      setImportError('Silakan tempel teks JSON backup terlebih dahulu.');
      return;
    }
    try {
      const items = parseImportJSON(importText);
      onImportCollection(items);
      setImportSuccess(true);
      setTimeout(() => {
        setImportSuccess(false);
        onClose();
      }, 1000);
    } catch (err: any) {
      setImportError(err.message || 'Format data JSON tidak valid.');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const items = parseImportJSON(content);
        onImportCollection(items);
        setImportSuccess(true);
        setTimeout(() => {
          setImportSuccess(false);
          onClose();
        }, 1000);
      } catch (err: any) {
        setImportError(err.message || 'Gagal memproses file JSON.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto animate-in fade-in">
      <div 
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-3xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-indigo-400" />
            <h2 className="font-['Outfit'] text-lg font-bold text-white">
              Statistik Koleksi & Backup Data
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-6 space-y-6">
          {/* Key Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <span className="text-xs text-slate-400 block">Total Anime</span>
              <span className="text-2xl font-extrabold text-white font-['Outfit']">
                {stats.total}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <span className="text-xs text-slate-400 block">Total Episode</span>
              <span className="text-2xl font-extrabold text-indigo-400 font-['Outfit']">
                {stats.totalEpisodes}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <span className="text-xs text-slate-400 block">Waktu Nonton</span>
              <span className="text-2xl font-extrabold text-emerald-400 font-['Outfit']">
                {stats.estimatedHours} <span className="text-xs font-medium text-slate-400">jam</span>
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <span className="text-xs text-slate-400 block">Rata-rata Rating</span>
              <span className="text-2xl font-extrabold text-amber-400 font-['Outfit'] flex items-center gap-1">
                <Star className="w-4 h-4 fill-amber-400" />
                {stats.avgRating}
              </span>
            </div>
          </div>

          {/* Tier & Status Distribution */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Status Breakdown */}
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Distribusi Status Tontonan
              </h3>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between items-center text-emerald-300">
                  <span>✓ Sudah Ditonton:</span>
                  <span className="font-bold">{stats.watched} ({stats.total ? Math.round((stats.watched / stats.total) * 100) : 0}%)</span>
                </div>
                <div className="flex justify-between items-center text-sky-300">
                  <span>▶ Sedang Ditonton:</span>
                  <span className="font-bold">{stats.watching} ({stats.total ? Math.round((stats.watching / stats.total) * 100) : 0}%)</span>
                </div>
                <div className="flex justify-between items-center text-amber-300">
                  <span>★ Wishlist:</span>
                  <span className="font-bold">{stats.planToWatch} ({stats.total ? Math.round((stats.planToWatch / stats.total) * 100) : 0}%)</span>
                </div>
              </div>
            </div>

            {/* Tier Breakdown */}
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Distribusi Peringkat Tier
              </h3>
              <div className="grid grid-cols-5 gap-1.5 text-center">
                <div className="p-2 rounded-lg bg-rose-950/50 border border-rose-500/30">
                  <span className="block text-xs font-black text-rose-400">S</span>
                  <span className="text-sm font-bold text-white">{stats.tierCounts.S}</span>
                </div>
                <div className="p-2 rounded-lg bg-amber-950/50 border border-amber-500/30">
                  <span className="block text-xs font-black text-amber-400">A</span>
                  <span className="text-sm font-bold text-white">{stats.tierCounts.A}</span>
                </div>
                <div className="p-2 rounded-lg bg-emerald-950/50 border border-emerald-500/30">
                  <span className="block text-xs font-black text-emerald-400">B</span>
                  <span className="text-sm font-bold text-white">{stats.tierCounts.B}</span>
                </div>
                <div className="p-2 rounded-lg bg-sky-950/50 border border-sky-500/30">
                  <span className="block text-xs font-black text-sky-400">C</span>
                  <span className="text-sm font-bold text-white">{stats.tierCounts.C}</span>
                </div>
                <div className="p-2 rounded-lg bg-purple-950/50 border border-purple-500/30">
                  <span className="block text-xs font-black text-purple-400">D</span>
                  <span className="text-sm font-bold text-white">{stats.tierCounts.D}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Top Genres */}
          {stats.topGenres.length > 0 && (
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Genre Paling Sering Ada di Koleksi Anda
              </h3>
              <div className="flex flex-wrap gap-2 pt-1">
                {stats.topGenres.map(([genre, count]) => (
                  <span
                    key={genre}
                    className="px-3 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-indigo-300"
                  >
                    {genre} <span className="text-slate-400 font-normal">({count})</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Backup & Export / Import Section */}
          <div className="p-5 rounded-2xl bg-indigo-950/30 border border-indigo-500/30 space-y-4">
            <h3 className="font-['Outfit'] text-base font-bold text-white flex items-center gap-2">
              <Download className="w-4 h-4 text-indigo-400" />
              <span>Ekspor & Impor Cadangan (JSON)</span>
            </h3>
            <p className="text-xs text-slate-300">
              Simpan cadangan data koleksi Anda atau pulihkan dari file JSON yang pernah Anda simpan sebelumnya.
            </p>

            {/* Export Buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleDownloadJSON}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/30 transition-all"
              >
                <Download className="w-4 h-4" />
                <span>Unduh File Backup (.json)</span>
              </button>

              <button
                type="button"
                onClick={handleCopyJSON}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all"
              >
                {copiedJSON ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{copiedJSON ? 'Tersalin ke Clipboard!' : 'Salin JSON'}</span>
              </button>
            </div>

            {/* Import Box */}
            <div className="pt-3 border-t border-slate-800 space-y-2">
              <label className="block text-xs font-semibold text-slate-300">
                Impor Data Backup:
              </label>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileUpload}
                  className="text-xs text-slate-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-800 file:text-indigo-300 hover:file:bg-slate-700 cursor-pointer"
                />
              </div>

              <textarea
                rows={3}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="Atau tempel (paste) kode JSON cadangan di sini..."
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
              />

              {importError && (
                <p className="text-xs text-rose-400 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{importError}</span>
                </p>
              )}

              {importSuccess && (
                <p className="text-xs text-emerald-400 flex items-center gap-1 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Data koleksi berhasil diimpor!</span>
                </p>
              )}

              {importText.trim() && (
                <button
                  type="button"
                  onClick={handleImportSubmit}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-600/30"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Proses Impor Teks JSON</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-900 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { ActiveTab, AppSession, SeasonPreference, SeasonTheme } from '../types';
import { SEASON_CONFIGS } from '../utils/seasonTheme';
import {
  Search,
  BookmarkCheck,
  Trophy,
  BarChart3,
  Gamepad2,
  Sun,
  Snowflake,
  Leaf,
  Flower2,
  LogIn,
  LogOut,
  ChevronDown,
  Shield,
  User as UserIcon,
  RefreshCw,
} from 'lucide-react';

interface NavbarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  collectionCount: {
    total: number;
    watched: number;
    watching: number;
    planToWatch: number;
  };
  seasonPref: SeasonPreference;
  activeSeason: SeasonTheme;
  onChangeSeasonPref: (pref: SeasonPreference) => void;
  session: AppSession;
  onOpenAuth: () => void;
  onSignOut: () => Promise<void>;
}

const SEASON_ICONS: Record<SeasonTheme, React.ComponentType<{ className?: string }>> = {
  spring: Flower2,
  summer: Sun,
  fall: Leaf,
  winter: Snowflake,
};

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  collectionCount,
  seasonPref,
  activeSeason,
  onChangeSeasonPref,
  session,
  onOpenAuth,
  onSignOut,
}) => {
  const [seasonMenuOpen, setSeasonMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  useEffect(() => {
    const close = () => {
      setSeasonMenuOpen(false);
      setAccountMenuOpen(false);
    };
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const ActiveSeasonIcon = SEASON_ICONS[activeSeason];
  const seasonLabelShort =
    activeSeason === 'spring'
      ? 'Spring'
      : activeSeason === 'summer'
      ? 'Summer'
      : activeSeason === 'fall'
      ? 'Fall'
      : 'Winter';

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    mobileLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'search', label: 'Cari Anime', mobileLabel: 'Cari', icon: Search },
    { id: 'collection', label: `Koleksi (${collectionCount.total})`, mobileLabel: 'Koleksi', icon: BookmarkCheck },
    { id: 'tierlist', label: 'Tier List', mobileLabel: 'Tier', icon: Trophy },
    { id: 'quiz', label: 'Kuis', mobileLabel: 'Kuis', icon: Gamepad2 },
    { id: 'stats', label: 'Statistik', mobileLabel: 'Stats', icon: BarChart3 },
    ...(session.role === 'admin'
      ? [{ id: 'admin' as ActiveTab, label: 'Admin', mobileLabel: 'Admin', icon: Shield }]
      : []),
  ];

  const isAuthenticated = session.role !== 'guest';

  return (
    <header className="sticky top-0 z-40 bg-slate-950/82 backdrop-blur-md border-b border-slate-800/80 transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4 lg:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('search')}
            className="font-['Outfit'] font-bold text-lg sm:text-xl tracking-tight text-white hover:text-indigo-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Anime<span className="text-indigo-400">Vault</span>
          </button>

          {/* Zone 2: Clean Single-line Navigation Links */}
          <nav className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  id={`nav-tab-${item.id}`}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? item.id === 'admin'
                        ? 'border-amber-400 text-amber-200 font-semibold'
                        : 'border-indigo-400 text-white font-semibold'
                      : item.id === 'admin'
                      ? 'border-transparent text-amber-300/85 hover:text-amber-200 hover:border-amber-500/40'
                      : 'border-transparent text-slate-300 hover:text-white hover:border-slate-700'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Season Switcher + User Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Season Switcher */}
            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen(false);
                  setSeasonMenuOpen((o) => !o);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${SEASON_CONFIGS[activeSeason].accentSoftBg} ${SEASON_CONFIGS[activeSeason].accentBorder} ${SEASON_CONFIGS[activeSeason].accentText}`}
                title="Ubah Tema Musim"
              >
                <ActiveSeasonIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {seasonPref === 'auto' ? `${seasonLabelShort} (Auto)` : seasonLabelShort}
                </span>
                <ChevronDown className="w-3 h-3" />
              </button>

              {seasonMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl p-1.5 z-50 text-xs space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      onChangeSeasonPref('auto');
                      setSeasonMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg transition-colors cursor-pointer flex items-center justify-between ${
                      seasonPref === 'auto'
                        ? 'bg-indigo-600 text-white font-semibold'
                        : 'text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <span>Otomatis (Sesuai Kalender)</span>
                  </button>
                  <div className="border-t border-slate-800 my-1" />
                  {(['spring', 'summer', 'fall', 'winter'] as SeasonTheme[]).map((s) => {
                    const Icon = SEASON_ICONS[s];
                    const cfg = SEASON_CONFIGS[s];
                    const isSelected = seasonPref === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          onChangeSeasonPref(s);
                          setSeasonMenuOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg transition-colors cursor-pointer flex items-center gap-2 ${
                          isSelected
                            ? 'bg-indigo-600 text-white font-semibold'
                            : 'text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{cfg.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Auth / Account Menu */}
            {isAuthenticated ? (
              <div className="relative" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => {
                    setSeasonMenuOpen(false);
                    setAccountMenuOpen((o) => !o);
                  }}
                  className={`flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    session.role === 'admin'
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-200 hover:bg-amber-500/20'
                      : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {session.photoURL ? (
                    <img
                      src={session.photoURL}
                      alt={session.displayName}
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-full object-cover border border-slate-600 shrink-0"
                    />
                  ) : session.role === 'admin' ? (
                    <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  ) : (
                    <UserIcon className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  )}
                  <span className="hidden sm:inline max-w-[110px] truncate">
                    {session.displayName}
                  </span>
                  <ChevronDown className="w-3 h-3 shrink-0" />
                </button>

                {accountMenuOpen && (
                  <div className="absolute right-0 mt-2 w-60 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl p-1.5 z-50 text-xs space-y-1">
                    <div className="px-3 py-2 border-b border-slate-800">
                      <p className="font-bold text-white truncate">{session.displayName}</p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {session.role === 'admin' ? 'Admin' : 'User'}
                        {session.isDemo ? ' · Mode Testing' : ''}
                      </p>
                    </div>

                    {session.role === 'admin' && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('admin');
                          setAccountMenuOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg text-amber-300 hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        <span>Panel Admin</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onOpenAuth();
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-slate-200 hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Ganti Akun / Mode Testing</span>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        setAccountMenuOpen(false);
                        await onSignOut();
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-rose-300 hover:bg-rose-950/50 flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Keluar (Mode Guest)</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Masuk</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Compact Mobile Bottom Navigation Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-slate-950/95 backdrop-blur-lg border-t border-slate-800 px-1.5 py-1.5 flex items-center justify-around overflow-x-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 py-1 px-1.5 rounded-lg text-[10px] font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? item.id === 'admin'
                    ? 'text-amber-300 font-semibold'
                    : 'text-indigo-400 font-semibold'
                  : 'text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.mobileLabel}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
};

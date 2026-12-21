import { SeasonPreference, SeasonTheme } from '../types';
import springImg from '../assets/images/season_spring_anime_1797617258702.jpg';
import summerImg from '../assets/images/season_summer_anime_1797617260022.jpg';
import fallImg from '../assets/images/season_fall_anime_1797617259887.jpg';
import winterImg from '../assets/images/season_winter_anime_1797617259771.jpg';

const SEASON_PREF_KEY = 'anime_vault_season_pref_v1';

export interface SeasonConfig {
  id: SeasonTheme;
  label: string;
  japaneseLabel: string;
  monthsLabel: string;
  imageUrl: string;
  characterNote: string;
  accentHex: string;
  accentSoftBg: string;
  accentBorder: string;
  accentText: string;
  heroGradient: string;
  scrimClass: string;
  particleType: 'sakura' | 'firefly' | 'maple' | 'snow';
}

export const SEASON_CONFIGS: Record<SeasonTheme, SeasonConfig> = {
  spring: {
    id: 'spring',
    label: 'Spring (Musim Semi)',
    japaneseLabel: '春 · Sakura',
    monthsLabel: 'Maret – Mei',
    imageUrl: springImg,
    characterNote: 'Suasana kelopak sakura dan karakter anime musim semi',
    accentHex: '#ec4899',
    accentSoftBg: 'bg-pink-500/15',
    accentBorder: 'border-pink-500/35',
    accentText: 'text-pink-300',
    heroGradient: 'from-slate-950/90 via-pink-950/40 to-slate-950/50',
    scrimClass: 'from-slate-950/92 via-slate-950/72 to-slate-950/35',
    particleType: 'sakura',
  },
  summer: {
    id: 'summer',
    label: 'Summer (Musim Panas)',
    japaneseLabel: '夏 · Matsuri',
    monthsLabel: 'Juni – Agustus',
    imageUrl: summerImg,
    characterNote: 'Suasana festival musim panas dengan karakter berbusana yukata',
    accentHex: '#f59e0b',
    accentSoftBg: 'bg-amber-500/15',
    accentBorder: 'border-amber-500/35',
    accentText: 'text-amber-300',
    heroGradient: 'from-slate-950/90 via-amber-950/35 to-slate-950/50',
    scrimClass: 'from-slate-950/94 via-slate-950/75 to-slate-950/35',
    particleType: 'firefly',
  },
  fall: {
    id: 'fall',
    label: 'Fall (Musim Gugur)',
    japaneseLabel: '秋 · Momiji',
    monthsLabel: 'September – November',
    imageUrl: fallImg,
    characterNote: 'Suasana daun maple senja dan karakter anime musim gugur',
    accentHex: '#f97316',
    accentSoftBg: 'bg-orange-500/15',
    accentBorder: 'border-orange-500/35',
    accentText: 'text-orange-300',
    heroGradient: 'from-slate-950/90 via-orange-950/40 to-slate-950/50',
    scrimClass: 'from-slate-950/92 via-slate-950/72 to-slate-950/35',
    particleType: 'maple',
  },
  winter: {
    id: 'winter',
    label: 'Winter (Musim Dingin)',
    japaneseLabel: '冬 · Yuki',
    monthsLabel: 'Desember – Februari',
    imageUrl: winterImg,
    characterNote: 'Suasana salju malam hangat dan karakter anime musim dingin',
    accentHex: '#38bdf8',
    accentSoftBg: 'bg-sky-500/15',
    accentBorder: 'border-sky-500/35',
    accentText: 'text-sky-300',
    heroGradient: 'from-slate-950/90 via-sky-950/40 to-slate-950/50',
    scrimClass: 'from-slate-950/90 via-slate-950/70 to-slate-950/35',
    particleType: 'snow',
  },
};

export function detectCalendarSeason(date = new Date()): SeasonTheme {
  const month = date.getMonth(); // 0 = Jan ... 11 = Dec
  if (month >= 2 && month <= 4) return 'spring';
  if (month >= 5 && month <= 7) return 'summer';
  if (month >= 8 && month <= 10) return 'fall';
  return 'winter';
}

export function getSavedSeasonPreference(): SeasonPreference {
  try {
    const val = localStorage.getItem(SEASON_PREF_KEY);
    if (val === 'auto' || val === 'spring' || val === 'summer' || val === 'fall' || val === 'winter') {
      return val;
    }
  } catch {
    // Ignore
  }
  return 'auto';
}

export function saveSeasonPreference(pref: SeasonPreference): void {
  try {
    localStorage.setItem(SEASON_PREF_KEY, pref);
  } catch {
    // Ignore
  }
}

export function resolveSeasonTheme(pref: SeasonPreference): SeasonTheme {
  return pref === 'auto' ? detectCalendarSeason() : pref;
}

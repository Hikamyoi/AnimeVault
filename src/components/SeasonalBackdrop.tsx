import React, { useEffect, useState } from 'react';
import { SeasonTheme } from '../types';
import { SEASON_CONFIGS } from '../utils/seasonTheme';
import {
  fetchSeasonalShowcase,
  getCachedSeasonalShowcase,
  SeasonalShowcaseItem,
} from '../services/seasonalArtwork';

interface SeasonalBackdropProps {
  season: SeasonTheme;
}

const PARTICLE_SEEDS = [
  { left: '8%', delay: '0s', duration: '11s', size: 8 },
  { left: '19%', delay: '2.5s', duration: '14s', size: 10 },
  { left: '32%', delay: '1.2s', duration: '12s', size: 7 },
  { left: '46%', delay: '4s', duration: '15s', size: 9 },
  { left: '58%', delay: '0.8s', duration: '13s', size: 11 },
  { left: '71%', delay: '3.2s', duration: '10.5s', size: 8 },
  { left: '84%', delay: '1.8s', duration: '12.5s', size: 10 },
  { left: '93%', delay: '5s', duration: '14.5s', size: 7 },
];

const SEASON_AMBIENT_GRADIENTS: Record<SeasonTheme, string> = {
  spring: 'from-slate-950 via-pink-950/30 to-slate-950',
  summer: 'from-slate-950 via-amber-950/25 to-slate-950',
  fall: 'from-slate-950 via-orange-950/30 to-slate-950',
  winter: 'from-slate-950 via-sky-950/30 to-slate-950',
};

export const SeasonalBackdrop: React.FC<SeasonalBackdropProps> = ({ season }) => {
  const config = SEASON_CONFIGS[season];
  const [items, setItems] = useState<SeasonalShowcaseItem[]>(() =>
    getCachedSeasonalShowcase(season)
  );
  const [failedIds, setFailedIds] = useState<Record<number, boolean>>({});

  useEffect(() => {
    let active = true;
    setFailedIds({});
    const cached = getCachedSeasonalShowcase(season);
    if (cached.length > 0) {
      setItems(cached);
      return;
    }
    setItems([]);
    fetchSeasonalShowcase(season).then((list) => {
      if (!active || list.length === 0) return;
      setItems(list);
    });
    return () => {
      active = false;
    };
  }, [season]);

  const posters = items.filter((item) => !failedIds[item.id]).slice(0, 6);

  return (
    <div
      className={`fixed inset-0 z-0 pointer-events-none overflow-hidden select-none bg-gradient-to-br ${SEASON_AMBIENT_GRADIENTS[season]}`}
      aria-hidden="true"
    >
      {/* Real 2026 Seasonal Anime Poster Mosaic Backdrop */}
      {posters.length > 0 && (
        <div className="absolute inset-0 grid grid-cols-3 md:grid-cols-6 gap-0 opacity-30 scale-[1.03]">
          {posters.map((item) => (
            <div key={`${season}-${item.id}`} className="relative w-full h-full overflow-hidden">
              <img
                src={item.coverImage}
                alt={item.title}
                referrerPolicy="no-referrer"
                loading="lazy"
                onError={() => setFailedIds((prev) => ({ ...prev, [item.id]: true }))}
                className="w-full h-full object-cover object-center blur-[1.5px]"
              />
            </div>
          ))}
        </div>
      )}

      {/* Measured Readability Contrast Scrim */}
      <div className={`absolute inset-0 bg-gradient-to-r ${config.scrimClass}`} />
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/85 via-slate-950/65 to-slate-950/95" />

      {/* Gentle Ambient Seasonal Particles */}
      {PARTICLE_SEEDS.map((p, idx) => {
        if (config.particleType === 'firefly') {
          return (
            <span
              key={idx}
              className="seasonal-particle-float absolute rounded-full bg-amber-300/75 shadow-[0_0_8px_rgba(252,211,77,0.7)]"
              style={{
                left: p.left,
                top: `${15 + (idx * 9) % 70}%`,
                width: `${p.size - 2}px`,
                height: `${p.size - 2}px`,
                animationDelay: p.delay,
                animationDuration: p.duration,
              }}
            />
          );
        }

        const particleClass =
          config.particleType === 'sakura'
            ? 'bg-pink-300/70 rounded-tl-full rounded-br-full'
            : config.particleType === 'maple'
            ? 'bg-orange-400/70 rounded-tr-full rounded-bl-full'
            : 'bg-sky-100/75 rounded-full';

        return (
          <span
            key={idx}
            className={`seasonal-particle-fall absolute -top-4 ${particleClass}`}
            style={{
              left: p.left,
              width: `${p.size}px`,
              height: `${p.size}px`,
              animationDelay: p.delay,
              animationDuration: p.duration,
            }}
          />
        );
      })}
    </div>
  );
};

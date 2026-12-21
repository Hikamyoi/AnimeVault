import React from 'react';
import { SeasonTheme } from '../types';
import { SEASON_CONFIGS } from '../utils/seasonTheme';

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

export const SeasonalBackdrop: React.FC<SeasonalBackdropProps> = ({ season }) => {
  const config = SEASON_CONFIGS[season];

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none bg-slate-950"
      aria-hidden="true"
    >
      {/* Seasonal Anime Artwork */}
      <img
        key={season}
        src={config.imageUrl}
        alt={config.characterNote}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover object-right md:object-center opacity-55 transition-opacity duration-500"
      />

      {/* Measured Readability Contrast Scrim */}
      <div
        className={`absolute inset-0 bg-gradient-to-r ${config.scrimClass}`}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-transparent to-slate-950/95" />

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

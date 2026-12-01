import React from 'react';
import { MapSpec } from '../game/types';

interface MiniMapPreviewProps {
  map: MapSpec;
  selected: boolean;
  onSelect: () => void;
  featured?: boolean;
}

export const MiniMapPreview: React.FC<MiniMapPreviewProps> = ({
  map,
  selected,
  onSelect,
  featured = false,
}) => {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group flex flex-col overflow-hidden rounded-xl border-2 text-left transition-all cursor-pointer ${
        selected
          ? 'border-amber-400 bg-amber-500/15 shadow-lg shadow-amber-500/20'
          : 'border-slate-700/80 bg-[#0c120f]/90 hover:border-slate-500'
      }`}
    >
      {/* Miniature Visual Map */}
      <div
        className={`relative w-full overflow-hidden border-b border-slate-800 ${
          featured ? 'h-28 sm:h-32' : 'h-16 sm:h-20'
        }`}
        style={{ backgroundColor: map.floorColor }}
      >
        <svg viewBox="0 0 2400 1700" className="w-full h-full">
          {/* Subtle grid */}
          <defs>
            <pattern
              id={`grid-${map.id}-${featured ? 'feat' : 'card'}`}
              width="240"
              height="240"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 240 0 L 0 0 0 240"
                fill="none"
                stroke={map.accentColor}
                strokeWidth="4"
                opacity="0.14"
              />
            </pattern>
          </defs>
          <rect
            width="2400"
            height="1700"
            fill={`url(#grid-${map.id}-${featured ? 'feat' : 'card'})`}
          />

          {/* Arena Landmark Center */}
          {map.id === 'rooftop_helipad' && (
            <circle cx="1200" cy="850" r="240" fill="none" stroke={map.accentColor} strokeWidth="18" opacity="0.35" />
          )}
          {(map.id === 'bio_lab' || map.id === 'bio_reactor' || map.id === 'ancient_ruins') && (
            <circle cx="1200" cy="850" r="210" fill="none" stroke={map.accentColor} strokeWidth="14" opacity="0.32" />
          )}

          {/* Arena Border */}
          <rect
            x="40"
            y="40"
            width="2320"
            height="1620"
            fill="none"
            stroke={map.borderColor}
            strokeWidth="30"
            opacity="0.75"
          />

          {/* Obstacles */}
          {map.obstacles.map((o) => {
            const fill =
              o.kind === 'car'
                ? '#64748b'
                : o.kind === 'glass_wall'
                  ? '#38bdf8'
                  : o.kind === 'train_car'
                    ? '#a1a1aa'
                    : map.accentColor;
            return (
              <rect
                key={o.id}
                x={o.x}
                y={o.y}
                width={o.w}
                height={o.h}
                rx={o.kind === 'car' || o.kind === 'train_car' ? '18' : '10'}
                fill={fill}
                opacity="0.82"
              />
            );
          })}

          {/* Zombie Spawn (Green) */}
          <circle cx={map.zombieSpawn.x} cy={map.zombieSpawn.y} r="90" fill="#4ade80" opacity="0.28" />
          <circle cx={map.zombieSpawn.x} cy={map.zombieSpawn.y} r="55" fill="#4ade80" />

          {/* Human Spawn (Blue) */}
          <circle cx={map.humanSpawn.x} cy={map.humanSpawn.y} r="90" fill="#38bdf8" opacity="0.28" />
          <circle cx={map.humanSpawn.x} cy={map.humanSpawn.y} r="55" fill="#38bdf8" />
        </svg>

        {selected && (
          <span className="absolute top-1.5 right-1.5 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950 shadow">
            ACTIVE
          </span>
        )}
        <div className="absolute bottom-1 left-1.5 flex items-center gap-1.5 text-[9px] font-mono-num text-slate-200/90 bg-black/55 px-1.5 py-0.5 rounded">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400" />Z
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-sky-400 ml-1" />H
        </div>
      </div>

      {/* Map Name & Details */}
      <div className="px-2.5 py-2">
        <div className="text-xs font-bold text-slate-100 truncate">{map.name}</div>
        {featured && (
          <div className="text-[11px] text-slate-300 line-clamp-1 mt-0.5">{map.subtitle}</div>
        )}
        <div className="text-[10px] text-slate-400 truncate font-mono-num mt-0.5">
          {map.obstacles.length} Cover · {map.barrelCount} Bio-Barrels
        </div>
      </div>
    </button>
  );
};

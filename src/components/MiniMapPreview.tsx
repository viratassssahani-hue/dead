import React from 'react';
import { MapSpec } from '../game/types';

interface MiniMapPreviewProps {
  map: MapSpec;
  selected: boolean;
  onSelect: () => void;
}

export const MiniMapPreview: React.FC<MiniMapPreviewProps> = ({ map, selected, onSelect }) => {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group flex flex-col overflow-hidden rounded-xl border-2 text-left transition-all cursor-pointer ${
        selected
          ? 'border-amber-400 bg-amber-500/15 shadow-lg shadow-amber-500/20 scale-[1.02]'
          : 'border-slate-700/80 bg-slate-900/80 hover:border-slate-500'
      }`}
    >
      {/* Miniature Visual Map */}
      <div
        className="relative w-full h-20 overflow-hidden border-b border-slate-800"
        style={{ backgroundColor: map.floorColor }}
      >
        <svg viewBox="0 0 2400 1700" className="w-full h-full">
          {/* Arena Border */}
          <rect
            x="40"
            y="40"
            width="2320"
            height="1620"
            fill="none"
            stroke={map.borderColor}
            strokeWidth="28"
            opacity="0.7"
          />
          {/* Obstacles */}
          {map.obstacles.map((o) => (
            <rect
              key={o.id}
              x={o.x}
              y={o.y}
              width={o.w}
              height={o.h}
              rx="14"
              fill={map.accentColor}
              opacity="0.75"
            />
          ))}
          {/* Zombie Spawn (Green) */}
          <circle cx={map.zombieSpawn.x} cy={map.zombieSpawn.y} r="65" fill="#4ade80" />
          {/* Human Spawn (Blue) */}
          <circle cx={map.humanSpawn.x} cy={map.humanSpawn.y} r="65" fill="#38bdf8" />
        </svg>
        {selected && (
          <span className="absolute top-1 right-1 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950">
            SELECTED
          </span>
        )}
      </div>

      {/* Map Name */}
      <div className="px-2.5 py-1.5">
        <div className="text-xs font-bold text-slate-100 truncate">{map.name}</div>
        <div className="text-[10px] text-slate-400 truncate">{map.obstacles.length} Cover · {map.barrelCount} Barrels</div>
      </div>
    </button>
  );
};

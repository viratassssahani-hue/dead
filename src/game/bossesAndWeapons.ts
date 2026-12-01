import { Enemy, MapId } from './types';

export type BossAbilityState = {
  shieldTimer: number;
  rageTimer: number;
  cloudTimer: number;
  abilityCooldown: number;
  telegraphTimer: number;
  pendingAttack: Enemy['telegraphKind'];
};

const bossStates = new Map<number, BossAbilityState>();

export function getBossState(id: number): BossAbilityState {
  let s = bossStates.get(id);
  if (!s) {
    s = {
      shieldTimer: 0,
      rageTimer: 0,
      cloudTimer: 0,
      abilityCooldown: 2.0,
      telegraphTimer: 0,
      pendingAttack: null,
    };
    bossStates.set(id, s);
  }
  return s;
}

export function clearBossState(id: number): void {
  bossStates.delete(id);
}

/**
 * Dramatic Boss Arrival VFX rendered while e.arrivalTimer > 0.
 * progress goes from 0 (start of drop/eruption) to 1 (boss touches down).
 */
export function drawBossArrivalEffect(
  ctx: CanvasRenderingContext2D,
  kind: 'human_commander' | 'mutation_king',
  x: number,
  y: number,
  radius: number,
  progress: number
): void {
  const p = Math.max(0, Math.min(1, progress));
  const t = performance.now() * 0.01;
  ctx.save();
  ctx.translate(x, y);

  if (kind === 'human_commander') {
    // Orbital Drop-Pod Reticle + Vertical Laser Beam + Shockwave
    const ringR = radius * (2.6 - p * 1.4);
    ctx.strokeStyle = `rgba(56, 189, 248, ${0.4 + p * 0.6})`;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, ringR, t * 0.4, t * 0.4 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Inner crimson target cross
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.15, 0, Math.PI * 2);
    ctx.moveTo(-radius * 1.5, 0);
    ctx.lineTo(radius * 1.5, 0);
    ctx.moveTo(0, -radius * 1.5);
    ctx.lineTo(0, radius * 1.5);
    ctx.stroke();

    // Orbital beam descending from sky
    const dropY = (1 - p) * -420;
    const beamGrad = ctx.createLinearGradient(0, dropY - 260, 0, 0);
    beamGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    beamGrad.addColorStop(0.6, 'rgba(56, 189, 248, 0.45)');
    beamGrad.addColorStop(1, 'rgba(239, 68, 68, 0.85)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(-18, dropY - 260, 36, 260 - dropY);

    // Drop Pod capsule
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-20, dropY - 26, 40, 44, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(0, dropY - 24, 12 + Math.sin(t * 2) * 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Mutation King Bio-Fissure Ground Eruption
    const crackR = radius * (1.2 + p * 1.5);
    ctx.fillStyle = `rgba(22, 163, 74, ${0.22 + p * 0.28})`;
    ctx.beginPath();
    ctx.arc(0, 0, crackR, 0, Math.PI * 2);
    ctx.fill();

    // Jagged earth fissure lines
    ctx.strokeStyle = '#a3e635';
    ctx.lineWidth = 3.5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a + 0.12) * crackR * 0.55, Math.sin(a + 0.12) * crackR * 0.55);
      ctx.lineTo(Math.cos(a) * crackR * 1.05, Math.sin(a) * crackR * 1.05);
      ctx.stroke();
    }

    // Erupting bio-spikes rising from center
    ctx.fillStyle = '#4ade80';
    for (let s = 0; s < 5; s++) {
      const a = (s / 5) * Math.PI * 2 + t * 0.3;
      const len = 18 + p * 28;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.25) * 10, Math.sin(a - 0.25) * 10);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.lineTo(Math.cos(a + 0.25) * 10, Math.sin(a + 0.25) * 10);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Draws clear attack telegraphs while a boss is winding up a special attack.
 */
export function drawBossSpecialTelegraph(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  bs: BossAbilityState
): void {
  if (!bs.pendingAttack || bs.telegraphTimer <= 0) return;
  const tx = e.telegraphX ?? e.x;
  const ty = e.telegraphY ?? e.y;
  const ang = e.telegraphAngle ?? e.angle;

  ctx.save();
  if (bs.pendingAttack === 'laser') {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 6]);
    for (let k = -2; k <= 2; k++) {
      const a = ang + k * 0.14;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + Math.cos(a) * 560, e.y + Math.sin(a) * 560);
      ctx.stroke();
    }
  } else if (bs.pendingAttack === 'missile') {
    for (let k = -2; k <= 2; k++) {
      const px = tx + Math.cos(ang + k * 0.45) * (k === 0 ? 0 : 75);
      const py = ty + Math.sin(ang + k * 0.45) * (k === 0 ? 0 : 75);
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.85)';
      ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (bs.pendingAttack === 'slam' || bs.pendingAttack === 'leap') {
    const rad = bs.pendingAttack === 'slam' ? 185 : 155;
    ctx.strokeStyle = e.kind === 'mutation_king' ? 'rgba(74, 222, 128, 0.85)' : 'rgba(239, 68, 68, 0.85)';
    ctx.fillStyle = e.kind === 'mutation_king' ? 'rgba(74, 222, 128, 0.16)' : 'rgba(239, 68, 68, 0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(tx, ty, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (bs.pendingAttack === 'acid_nova') {
    ctx.strokeStyle = 'rgba(163, 230, 53, 0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius + 46, 0, Math.PI * 2);
    ctx.stroke();
  } else if (bs.pendingAttack === 'bone_fan') {
    ctx.fillStyle = 'rgba(190, 242, 100, 0.15)';
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.arc(e.x, e.y, 380, ang - 0.42, ang + 0.42);
    ctx.closePath();
    ctx.fill();
  } else if (bs.pendingAttack === 'orbital_strike') {
    for (let k = -2; k <= 2; k++) {
      const ox = tx + k * 68;
      const oy = ty + (k % 2 === 0 ? 0 : 48);
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ox, oy, 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (bs.pendingAttack === 'drone_summon') {
    for (const side of [-1, 1]) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(e.x + side * 85, e.y, 32, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (bs.pendingAttack === 'shockwave_roar') {
    ctx.strokeStyle = 'rgba(163, 230, 53, 0.9)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius + 95, 0, Math.PI * 2);
    ctx.stroke();
  } else if (bs.pendingAttack === 'horde_summon') {
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3;
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
      ctx.fillStyle = 'rgba(22, 163, 74, 0.16)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(e.x + Math.cos(a) * 85, e.y + Math.sin(a) * 85, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Renders distinct bespoke floor landmarks for ALL 6 zombie biome maps.
 */
export function renderMapFloorDetails(
  ctx: CanvasRenderingContext2D,
  mapId: MapId,
  worldW: number,
  worldH: number
): void {
  const cx = worldW / 2;
  const cy = worldH / 2;

  if (mapId === 'overgrown_grassland') {
    ctx.save();
    // Mossy grass patches & winding dirt infection trail
    const patches = [
      [480, 420, 170],
      [1820, 440, 190],
      [620, 1280, 200],
      [1760, 1260, 165],
      [1200, 560, 140],
      [1200, 1140, 140],
    ];
    for (const [px, py, r] of patches) {
      ctx.fillStyle = 'rgba(74, 222, 128, 0.08)';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Winding dirt path between spawns
    ctx.strokeStyle = 'rgba(120, 90, 58, 0.28)';
    ctx.lineWidth = 86;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(380, cy);
    ctx.bezierCurveTo(850, cy - 210, 1550, cy + 210, worldW - 380, cy);
    ctx.stroke();

    // Scattered grass blades
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.22)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 36; i++) {
      const gx = 160 + ((i * 397) % (worldW - 320));
      const gy = 160 + ((i * 541) % (worldH - 320));
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 5, gy - 12);
      ctx.moveTo(gx + 5, gy);
      ctx.lineTo(gx + 8, gy - 13);
      ctx.stroke();
    }
    ctx.restore();
  } else if (mapId === 'scorched_desert') {
    ctx.save();
    // Sweeping sand dune ridges
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.14)';
    ctx.lineWidth = 6;
    for (let y = 260; y <= worldH - 240; y += 260) {
      ctx.beginPath();
      ctx.moveTo(80, y);
      ctx.bezierCurveTo(700, y - 90, 1650, y + 90, worldW - 80, y - 20);
      ctx.stroke();
    }
    // Cracked dry oasis basin in center
    ctx.fillStyle = 'rgba(217, 119, 6, 0.12)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 340, 210, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.2)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  } else if (mapId === 'plague_swamp') {
    const pulse = 0.78 + Math.sin(performance.now() * 0.0035) * 0.22;
    ctx.save();
    // Bubbling toxic mire pools
    const pools = [
      [cx, cy, 240],
      [740, 1080, 155],
      [1660, 620, 155],
      [1200, 320, 120],
      [1200, 1380, 120],
    ];
    for (const [px, py, r] of pools) {
      ctx.fillStyle = `rgba(132, 204, 22, ${0.12 * pulse})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(163, 230, 53, 0.24)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();
  } else if (mapId === 'cursed_graveyard') {
    ctx.save();
    // Cobblestone cross paths
    ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.fillRect(140, cy - 58, worldW - 280, 116);
    ctx.fillRect(cx - 58, 140, 116, worldH - 280);
    // Necrotic ritual ring
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.24)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 225, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.arc(cx, cy, 160, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  } else if (mapId === 'frostbite_tundra') {
    ctx.save();
    // Frozen ice sheet center
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 380, 240, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Ice crack lines
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * 290, cy + Math.sin(a) * 190);
      ctx.stroke();
    }
    ctx.restore();
  } else if (mapId === 'ashen_wasteland') {
    const glow = 0.72 + Math.sin(performance.now() * 0.0045) * 0.28;
    ctx.save();
    // Glowing magma fissures
    ctx.strokeStyle = `rgba(249, 115, 22, ${0.26 * glow})`;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(260, 320);
    ctx.lineTo(820, 680);
    ctx.lineTo(1200, 850);
    ctx.lineTo(1580, 1020);
    ctx.lineTo(2140, 1380);
    ctx.moveTo(2140, 320);
    ctx.lineTo(1540, 680);
    ctx.lineTo(1200, 850);
    ctx.lineTo(860, 1020);
    ctx.lineTo(260, 1380);
    ctx.stroke();
    // Central scorched caldera
    ctx.fillStyle = `rgba(239, 68, 68, ${0.12 * glow})`;
    ctx.beginPath();
    ctx.arc(cx, cy, 240, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawHumanCommander(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  radius: number,
  state: BossAbilityState
): void {
  const t = performance.now() * 0.006;
  const flutter = Math.sin(t * 2.2) * 5;
  ctx.save();
  ctx.translate(x, y);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 6, radius * 1.15, radius * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(angle);

  // Flowing Animated Crimson Cape
  ctx.fillStyle = '#991b1b';
  ctx.strokeStyle = '#450a0a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-radius * 0.2, -radius * 0.85);
  ctx.quadraticCurveTo(-radius * 1.1, -radius * 1.1 + flutter * 0.4, -radius * 1.75, -radius * 0.85 + flutter);
  ctx.lineTo(-radius * 1.55, 0 + flutter * 0.5);
  ctx.lineTo(-radius * 1.75, radius * 0.85 - flutter);
  ctx.quadraticCurveTo(-radius * 1.1, radius * 1.1 - flutter * 0.4, -radius * 0.2, radius * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cape red highlight fold
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-radius * 0.35, 0);
  ctx.lineTo(-radius * 1.4, flutter * 0.35);
  ctx.stroke();

  // Armored Torso & Shoulders
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-radius * 0.55, -radius * 0.92, radius * 1.05, radius * 1.84, 10);
  ctx.fill();
  ctx.stroke();

  // Left & Right Armored Pauldrons with Red Insignia
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-radius * 0.05, side * radius * 0.82, radius * 0.46, radius * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Red shoulder stripe
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-radius * 0.22, side * radius * 0.76 - 2, radius * 0.32, 4);
  }

  // Arms holding Heavy Assault Rifle
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(radius * 0.1, radius * 0.32, radius * 0.72, radius * 0.32, 5);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(radius * 0.15, -radius * 0.58, radius * 0.62, radius * 0.28, 5);
  ctx.fill();
  ctx.stroke();

  // Dual Shoulder Missile Pods
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-radius * 0.35, side * radius * 0.95 - 7, 18, 14);
    ctx.strokeRect(-radius * 0.35, side * radius * 0.95 - 7, 18, 14);
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(-radius * 0.2, side * radius * 0.95 - 3, 2.5, 0, Math.PI * 2);
    ctx.arc(-radius * 0.2, side * radius * 0.95 + 3, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Heavy Plasma Railgun
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(radius * 0.25, 2, radius * 1.15, 9);
  ctx.fillStyle = '#475569';
  ctx.fillRect(radius * 0.35, 3.5, radius * 0.75, 5);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(radius * 1.35, 4, 10, 4);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(radius * 1.25, 1.5, 4, 2);

  // Tactical Helmet
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(radius * 0.08, 0, radius * 0.54, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing Red Visor
  ctx.fillStyle = '#ef4444';
  ctx.shadowColor = '#ef4444';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(radius * 0.26, 0, radius * 0.34, -0.75, 0.75);
  ctx.lineTo(radius * 0.22, 0);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.restore();

  // Blue Hex Shield Mode
  if (state.shieldTimer > 0) {
    ctx.strokeStyle = '#38bdf8';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + t * 0.4;
      const px = Math.cos(a) * (radius + 16);
      const py = Math.sin(a) * (radius + 16);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  ctx.restore();
}

export function drawMutationKing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  radius: number,
  state: BossAbilityState
): void {
  const t = performance.now() * 0.007;
  const breathe = 1 + Math.sin(t) * 0.04;
  ctx.save();
  ctx.translate(x, y);

  if (state.cloudTimer > 0) {
    for (let i = 0; i < 6; i++) {
      const a = t * 0.6 + (i * Math.PI) / 3;
      const dist = radius + 24 + Math.sin(t * 2 + i) * 10;
      ctx.fillStyle = 'rgba(74, 222, 128, 0.16)';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, 16, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (state.rageTimer > 0) {
    ctx.strokeStyle = '#a3e635';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const spikes = 12;
    for (let i = 0; i <= spikes; i++) {
      const a = (i / spikes) * Math.PI * 2 + t * 0.8;
      const r = i % 2 === 0 ? radius + 16 : radius + 6;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 8, radius * 1.25, radius * 0.95, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(angle);
  ctx.scale(breathe, breathe);

  // Pressurized Glowing Toxic Tank strapped to Back
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-radius * 1.15, -radius * 0.58, radius * 0.65, radius * 1.16, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#4ade80';
  ctx.shadowColor = '#4ade80';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.roundRect(-radius * 1.05, -radius * 0.44, radius * 0.42, radius * 0.88, 5);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(-radius * 0.84, -radius * 0.58, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#bef264';
  ctx.beginPath();
  ctx.arc(-radius * 0.84, -radius * 0.58, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = state.rageTimer > 0 ? '#5c7c2e' : '#4d6b38';
  ctx.strokeStyle = '#1a2e05';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(-radius * 0.12, 0, radius * 0.78, radius * 1.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#4d6b38';
  ctx.beginPath();
  ctx.ellipse(radius * 0.28, -radius * 0.82, radius * 0.52, radius * 0.34, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(radius * 0.42, -radius * 0.98, 10, 18);

  ctx.fillStyle = '#78716c';
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(radius * 0.38, radius * 0.78, radius * 0.62, radius * 0.42, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(radius * 0.48, radius * 0.5, 11, 24);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(radius * 0.52, radius * 0.42, 4, 6);
  ctx.fillRect(radius * 0.52, radius * 0.95, 4, 6);

  ctx.fillStyle = '#d6d3d1';
  ctx.strokeStyle = '#292524';
  ctx.lineWidth = 2;
  for (let c = -1; c <= 1; c++) {
    ctx.beginPath();
    ctx.moveTo(radius * 0.75, radius * 0.68 + c * 9);
    ctx.lineTo(radius * 1.48, radius * 0.62 + c * 11);
    ctx.lineTo(radius * 0.88, radius * 0.84 + c * 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = '#718355';
  ctx.strokeStyle = '#1a2e05';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(radius * 0.25, 0, radius * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#bef264';
  ctx.shadowColor = '#a3e635';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(radius * 0.52, -7, 4, 0, Math.PI * 2);
  ctx.arc(radius * 0.52, 7, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.restore();
}

export function drawZombieMeleeWeapon(
  ctx: CanvasRenderingContext2D,
  seed: number,
  radius: number,
  walkPhase: number
): void {
  const weaponIdx = Math.abs(Math.floor(seed)) % 10;
  const swing = Math.sin(walkPhase * 1.4) * 0.35;

  ctx.save();
  ctx.translate(radius * 0.55, radius * 0.5);
  ctx.rotate(swing - 0.25);

  switch (weaponIdx) {
    case 0:
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(18, 0);
      ctx.quadraticCurveTo(25, 0, 23, -7);
      ctx.stroke();
      break;
    case 1:
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(22, -2);
      ctx.stroke();
      break;
    case 2:
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(21, -2);
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(14, -7, 3, 10);
      ctx.fillRect(19, -7, 3, 10);
      break;
    case 3:
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(22, 0);
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(15, -8, 8, 10);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(16, -9, 6, 3);
      break;
    case 4:
      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(22, 0);
      ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.fillRect(17, -7, 7, 14);
      break;
    case 5:
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(0, -4, 10, 8);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(10, -2.5, 16, 5);
      break;
    case 6:
      ctx.fillStyle = '#78716c';
      ctx.fillRect(0, -2, 8, 4);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(8, -3, 17, 5);
      break;
    case 7:
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(19, 0);
      ctx.stroke();
      ctx.fillStyle = '#64748b';
      ctx.fillRect(16, -6, 6, 10);
      break;
    case 8:
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(18, 0);
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(17, -5);
      ctx.lineTo(26, 0);
      ctx.lineTo(17, 5);
      ctx.closePath();
      ctx.fill();
      break;
    default:
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, -2.5, 14, 5);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(14, -2.5, 11, 5);
      break;
  }

  ctx.restore();
}

export interface AnimatedWeaponRenderOpts {
  weaponId: string;
  radius: number;
  walkPhase: number;
  swingProgress: number;
  swingDir: number;
  recoilRatio: number;
  reloading: boolean;
  skinColor?: string;
  skinGlow?: string;
}

export function drawAnimatedEquippedWeapon(
  ctx: CanvasRenderingContext2D,
  opts: AnimatedWeaponRenderOpts
): void {
  const {
    weaponId,
    radius,
    walkPhase,
    swingProgress,
    swingDir,
    recoilRatio,
    reloading,
    skinColor,
    skinGlow,
  } = opts;
  const t = performance.now() * 0.001;
  const idleBob = Math.sin(walkPhase) * 1.1;
  const hasSkin = Boolean(skinColor && skinGlow);

  const isMelee =
    weaponId === 'bone_cleaver' ||
    weaponId === 'chainsaw' ||
    weaponId === 'stun_baton';

  ctx.save();
  if (hasSkin) {
    ctx.shadowColor = skinGlow!;
    ctx.shadowBlur = 9;
  }

  if (isMelee) {
    const isSwinging = swingProgress > 0 && swingProgress < 1;
    const sweepAngle = isSwinging
      ? (-1.05 + swingProgress * 2.2) * swingDir
      : Math.sin(walkPhase * 1.1) * 0.14 + 0.18;

    ctx.translate(radius * 0.42, radius * 0.46 + idleBob);
    ctx.rotate(sweepAngle);

    if (isSwinging) {
      ctx.save();
      ctx.globalAlpha = (1 - swingProgress) * 0.55;
      ctx.strokeStyle =
        weaponId === 'stun_baton'
          ? '#38bdf8'
          : weaponId === 'chainsaw'
            ? '#fbbf24'
            : hasSkin
              ? skinGlow!
              : '#f87171';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, 26, -0.55 * swingDir, 0.25 * swingDir, swingDir < 0);
      ctx.stroke();
      ctx.restore();
    }

    if (weaponId === 'bone_cleaver') {
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, -2, 11, 4);
      ctx.fillStyle = hasSkin ? skinColor! : '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(9, -4);
      ctx.lineTo(28, -6);
      ctx.lineTo(31, 4);
      ctx.lineTo(9, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = hasSkin ? skinGlow! : '#ef4444';
      ctx.fillRect(21, -5, 8, 9);
    } else if (weaponId === 'chainsaw') {
      const jitterY = Math.sin(t * 90) * (isSwinging ? 1.8 : 0.7);
      ctx.translate(0, jitterY);
      ctx.fillStyle = hasSkin ? skinColor! : '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(-2, -5, 13, 10, 2);
      ctx.fill();
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.roundRect(11, -3.5, 20, 7, 3);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      for (let tooth = 0; tooth < 4; tooth++) {
        const offset = (t * 45 + tooth * 5) % 18;
        ctx.fillRect(12 + offset, -5, 2.5, 2);
        ctx.fillRect(28 - offset, 3, 2.5, 2);
      }
    } else if (weaponId === 'stun_baton') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, -3, 15, 6);
      ctx.fillStyle = hasSkin ? skinColor! : '#38bdf8';
      ctx.fillRect(15, -3, 13, 6);
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(18, -5);
      ctx.lineTo(22, isSwinging ? -9 : -6);
      ctx.lineTo(27, 4);
      ctx.stroke();
    }

    ctx.restore();
    return;
  }

  const kick = Math.sin(recoilRatio * Math.PI) * 6.5;
  const tilt = reloading ? -0.42 + Math.sin(t * 14) * 0.06 : -recoilRatio * 0.14;
  ctx.translate(radius * 0.35 - kick, radius * 0.32 + idleBob * 0.6);
  ctx.rotate(tilt);

  let barrelEnd = 24;
  let flashColor = '#fde047';

  if (weaponId === 'scrap_revolver') {
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, -2.5, 8, 5);
    ctx.fillStyle = hasSkin ? skinColor! : '#94a3b8';
    ctx.fillRect(7, -2.5, 16, 4.5);
    ctx.fillStyle = hasSkin ? skinGlow! : '#f59e0b';
    ctx.fillRect(7, -3, 6, 5.5);
    barrelEnd = 23;
    flashColor = '#fbbf24';
  } else if (weaponId === 'tactical_smg') {
    ctx.fillStyle = hasSkin ? skinColor! : '#1e293b';
    ctx.fillRect(0, -3, 17, 6);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(17, -2, 9, 4);
    ctx.fillStyle = hasSkin ? skinGlow! : '#38bdf8';
    ctx.fillRect(8, 2, 4, 6);
    barrelEnd = 26;
    flashColor = '#7dd3fc';
  } else if (weaponId === 'riot_shotgun') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(-2, -3.5, 10, 7);
    ctx.fillStyle = hasSkin ? skinColor! : '#475569';
    ctx.fillRect(7, -3, 21, 5.5);
    ctx.fillStyle = hasSkin ? skinGlow! : '#fb923c';
    ctx.fillRect(12, 0.5, 9, 3.5);
    barrelEnd = 28;
    flashColor = '#fb923c';
  } else if (weaponId === 'bio_scattergun') {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, -3, 10, 6.5);
    ctx.fillStyle = hasSkin ? skinColor! : '#475569';
    ctx.fillRect(9, -3.5, 19, 7);
    ctx.fillStyle = hasSkin ? skinGlow! : '#fb923c';
    ctx.fillRect(21, -3.5, 7, 7);
    barrelEnd = 28;
    flashColor = '#fb923c';
  } else if (weaponId === 'acid_spitter') {
    ctx.fillStyle = '#065f46';
    ctx.beginPath();
    ctx.roundRect(2, -4, 18, 8, 3);
    ctx.fill();
    ctx.fillStyle = hasSkin ? skinGlow! : '#34d399';
    ctx.fillRect(18, -2.5, 10, 5);
    ctx.beginPath();
    ctx.arc(10, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    barrelEnd = 28;
    flashColor = '#4ade80';
  } else if (weaponId === 'pyro_thrower') {
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(0, -3.5, 16, 7);
    ctx.fillStyle = hasSkin ? skinColor! : '#f97316';
    ctx.fillRect(16, -2.5, 13, 5);
    const pf = 3.5 + Math.sin(t * 28) * 1.5;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(30, 0, pf, 0, Math.PI * 2);
    ctx.fill();
    barrelEnd = 30;
    flashColor = '#f97316';
  } else if (weaponId === 'laser_rifle') {
    ctx.fillStyle = hasSkin ? skinColor! : '#0f172a';
    ctx.fillRect(0, -3, 28, 6);
    ctx.fillStyle = hasSkin ? skinGlow! : '#f43f5e';
    ctx.fillRect(10, -2, 16, 4);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(28, -1.5, 6, 3);
    barrelEnd = 34;
    flashColor = '#fb7185';
  } else if (weaponId === 'spine_railgun') {
    ctx.fillStyle = hasSkin ? skinColor! : '#cbd5e1';
    ctx.fillRect(0, -3.5, 33, 7);
    ctx.fillStyle = hasSkin ? skinGlow! : '#38bdf8';
    ctx.fillRect(12, -2, 20, 4);
    barrelEnd = 34;
    flashColor = '#38bdf8';
  } else if (weaponId === 'rocket_launcher') {
    // RPG-7 Olive Tube + Flared Warhead Tip + Exhaust Vent
    ctx.fillStyle = hasSkin ? skinColor! : '#3f6212';
    ctx.beginPath();
    ctx.roundRect(-8, -4.5, 34, 9, 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-10, -5, 5, 10);
    ctx.fillStyle = hasSkin ? skinGlow! : '#ef4444';
    ctx.beginPath();
    ctx.moveTo(26, -5.5);
    ctx.lineTo(37, 0);
    ctx.lineTo(26, 5.5);
    ctx.closePath();
    ctx.fill();
    barrelEnd = 37;
    flashColor = '#fb923c';
  } else if (weaponId === 'minigun') {
    // Vulcan 6-Barrel Rotary Gatling
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-2, -5.5, 14, 11, 3);
    ctx.fill();
    const spinY = Math.sin(t * (recoilRatio > 0.1 ? 65 : 10)) * 2.2;
    ctx.fillStyle = hasSkin ? skinColor! : '#94a3b8';
    ctx.fillRect(12, -4.5, 19, 2.5);
    ctx.fillRect(12, -1.2 + spinY * 0.4, 20, 2.5);
    ctx.fillRect(12, 2, 19, 2.5);
    ctx.fillStyle = hasSkin ? skinGlow! : '#eab308';
    ctx.fillRect(24, -5, 3, 10);
    barrelEnd = 33;
    flashColor = '#fde047';
  } else if (weaponId === 'plasma_cannon') {
    // Glowing Bio-Plasma Twin Rail
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.roundRect(-1, -5, 25, 10, 4);
    ctx.fill();
    ctx.fillStyle = hasSkin ? skinColor! : '#9333ea';
    ctx.fillRect(8, -4.5, 21, 3);
    ctx.fillRect(8, 1.5, 21, 3);
    ctx.fillStyle = hasSkin ? skinGlow! : '#f0abfc';
    ctx.beginPath();
    ctx.arc(21, 0, 3.2 + Math.sin(t * 14) * 0.8, 0, Math.PI * 2);
    ctx.fill();
    barrelEnd = 31;
    flashColor = '#e879f9';
  }

  if (!reloading && recoilRatio > 0.48) {
    const fScale = (recoilRatio - 0.48) / 0.52;
    ctx.save();
    ctx.translate(barrelEnd + 2, 0);
    ctx.globalAlpha = Math.min(1, fScale * 1.2);
    ctx.fillStyle = flashColor;
    ctx.beginPath();
    ctx.moveTo(0, -5 * fScale);
    ctx.lineTo(15 * fScale, 0);
    ctx.lineTo(0, 5 * fScale);
    ctx.lineTo(5 * fScale, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(3 * fScale, 0, 3.2 * fScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

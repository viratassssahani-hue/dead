export type BossAbilityState = {
  shieldTimer: number;
  rageTimer: number;
  cloudTimer: number;
  abilityCooldown: number;
};

const bossStates = new Map<number, BossAbilityState>();

export function getBossState(id: number): BossAbilityState {
  let s = bossStates.get(id);
  if (!s) {
    s = { shieldTimer: 0, rageTimer: 0, cloudTimer: 0, abilityCooldown: 2.2 };
    bossStates.set(id, s);
  }
  return s;
}

export function clearBossState(id: number): void {
  bossStates.delete(id);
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
  // Right arm
  ctx.beginPath();
  ctx.roundRect(radius * 0.1, radius * 0.32, radius * 0.72, radius * 0.32, 5);
  ctx.fill();
  ctx.stroke();
  // Left support arm
  ctx.beginPath();
  ctx.roundRect(radius * 0.15, -radius * 0.58, radius * 0.62, radius * 0.28, 5);
  ctx.fill();
  ctx.stroke();

  // Dual Shoulder Missile Pods
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.5;
    ctx.fillRect(-radius * 0.35, side * radius * 0.95 - 7, 18, 14);
    ctx.strokeRect(-radius * 0.35, side * radius * 0.95 - 7, 18, 14);
    ctx.fillStyle = "#f97316";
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
  // Red laser sight dot on gun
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

  // Subtle Toxic Gas Wisps (no giant flat circle)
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

  // Jagged Rage Flames around Boss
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

  // Glowing Acid Core inside Tank
  ctx.fillStyle = '#4ade80';
  ctx.shadowColor = '#4ade80';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.roundRect(-radius * 1.05, -radius * 0.44, radius * 0.42, radius * 0.88, 5);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Tank nozzle cap
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(-radius * 0.84, -radius * 0.58, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#bef264';
  ctx.beginPath();
  ctx.arc(-radius * 0.84, -radius * 0.58, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Massive Hulking Shoulders & Muscular Back
  ctx.fillStyle = state.rageTimer > 0 ? '#5c7c2e' : '#4d6b38';
  ctx.strokeStyle = '#1a2e05';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(-radius * 0.12, 0, radius * 0.78, radius * 1.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Left Muscular Arm + Spiked Bracer
  ctx.fillStyle = '#4d6b38';
  ctx.beginPath();
  ctx.ellipse(radius * 0.28, -radius * 0.82, radius * 0.52, radius * 0.34, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Spiked Iron Bracer (Left)
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(radius * 0.42, -radius * 0.98, 10, 18);

  // RIGHT GIANT MUTATED CLAW ARM
  ctx.fillStyle = '#78716c';
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(radius * 0.38, radius * 0.78, radius * 0.62, radius * 0.42, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Spiked Iron Bracer (Right)
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(radius * 0.48, radius * 0.5, 11, 24);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(radius * 0.52, radius * 0.42, 4, 6);
  ctx.fillRect(radius * 0.52, radius * 0.95, 4, 6);

  // 3 Giant Bone Talons / Mutated Claws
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

  // Scarred Zombie Boss Head
  ctx.fillStyle = '#718355';
  ctx.strokeStyle = '#1a2e05';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(radius * 0.25, 0, radius * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing Neon-Green Eyes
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
    case 0: // Red Crowbar
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(18, 0);
      ctx.quadraticCurveTo(25, 0, 23, -7);
      ctx.stroke();
      break;
    case 1: // Baseball Bat
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(22, -2);
      ctx.stroke();
      break;
    case 2: // Spiked Bat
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
    case 3: // Fire Axe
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
    case 4: // Sledgehammer
      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(22, 0);
      ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.fillRect(17, -7, 7, 14);
      break;
    case 5: // Chainsaw
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(0, -4, 10, 8);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(10, -2.5, 16, 5);
      break;
    case 6: // Machete
      ctx.fillStyle = '#78716c';
      ctx.fillRect(0, -2, 8, 4);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(8, -3, 17, 5);
      break;
    case 7: // Pipe Wrench
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(19, 0);
      ctx.stroke();
      ctx.fillStyle = '#64748b';
      ctx.fillRect(16, -6, 6, 10);
      break;
    case 8: // Shovel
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
    default: // Stun Baton
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, -2.5, 14, 5);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(14, -2.5, 11, 5);
      break;
  }

  ctx.restore();
}

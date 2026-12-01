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
  ctx.save();
  ctx.translate(x, y);

  // Flowing Red Cape
  ctx.save();
  ctx.rotate(angle);
  ctx.fillStyle = '#991b1b';
  ctx.beginPath();
  ctx.moveTo(-6, -radius * 0.75);
  ctx.lineTo(-radius * 1.65, -radius * 0.95);
  ctx.lineTo(-radius * 1.45, radius * 0.95);
  ctx.lineTo(-6, radius * 0.75);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Dark Armored Shoulders & Helmet
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Red Visor
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(radius * 0.2, -7, 10, 14);

  // Heavy Assault Rifle
  ctx.fillStyle = '#334155';
  ctx.fillRect(radius * 0.4, 4, 24, 7);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(radius * 0.4 + 20, 5.5, 8, 4);
  ctx.restore();

  // Blue Hex Shield Mode
  if (state.shieldTimer > 0) {
    ctx.strokeStyle = '#38bdf8';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + performance.now() * 0.002;
      const px = Math.cos(a) * (radius + 14);
      const py = Math.sin(a) * (radius + 14);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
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
  ctx.save();
  ctx.translate(x, y);

  // Toxic Cloud Aura
  if (state.cloudTimer > 0) {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.01);
    ctx.fillStyle = `rgba(34, 197, 94, ${0.18 + pulse * 0.14})`;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Rage Mode Aura
  if (state.rageTimer > 0) {
    ctx.strokeStyle = '#a3e635';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 12, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.rotate(angle);

  // Glowing Green Toxic Tank on Back
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-radius * 1.15, -12, 16, 24);
  ctx.fillStyle = '#4ade80';
  ctx.fillRect(-radius * 1.05, -9, 10, 18);

  // Massive Mutant Body
  ctx.fillStyle = state.rageTimer > 0 ? '#65a30d' : '#4d7c0f';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1a2e05';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Giant Mutated Claw Arm
  ctx.fillStyle = '#a3e635';
  ctx.beginPath();
  ctx.moveTo(radius * 0.3, 8);
  ctx.lineTo(radius + 24, 2);
  ctx.lineTo(radius + 28, 16);
  ctx.lineTo(radius * 0.2, 18);
  ctx.closePath();
  ctx.fill();

  // Glowing Eyes
  ctx.fillStyle = '#bef264';
  ctx.beginPath();
  ctx.arc(radius * 0.45, -6, 3.5, 0, Math.PI * 2);
  ctx.arc(radius * 0.45, 6, 3.5, 0, Math.PI * 2);
  ctx.fill();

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

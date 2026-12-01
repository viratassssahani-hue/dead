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

export interface AnimatedWeaponRenderOpts {
  weaponId: string;
  radius: number;
  walkPhase: number;
  swingProgress: number; // 0 = idle, >0..1 = active melee swing
  swingDir: number;
  recoilRatio: number; // 0 = idle, 1 = just fired -> decays to 0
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
    weaponId === 'crowbar' ||
    weaponId === 'spiked_bat' ||
    weaponId === 'fire_axe' ||
    weaponId === 'chainsaw' ||
    weaponId === 'stun_baton';

  ctx.save();
  if (hasSkin) {
    ctx.shadowColor = skinGlow!;
    ctx.shadowBlur = 9;
  }

  if (isMelee) {
    // Smooth wide cleave arc from -1.1 to +1.15 * swingDir
    const isSwinging = swingProgress > 0 && swingProgress < 1;
    const sweepAngle = isSwinging
      ? (-1.05 + swingProgress * 2.2) * swingDir
      : Math.sin(walkPhase * 1.1) * 0.14 + 0.18;

    ctx.translate(radius * 0.42, radius * 0.46 + idleBob);
    ctx.rotate(sweepAngle);

    // Motion blur trail during active swing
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
    } else if (weaponId === 'crowbar') {
      ctx.strokeStyle = hasSkin ? skinColor! : '#dc2626';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(21, 0);
      ctx.quadraticCurveTo(28, 0, 26, -8);
      ctx.stroke();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(22, -2);
      ctx.lineTo(27, -7);
      ctx.stroke();
    } else if (weaponId === 'spiked_bat') {
      ctx.strokeStyle = hasSkin ? skinColor! : '#92400e';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(24, -1);
      ctx.stroke();
      ctx.fillStyle = hasSkin ? skinGlow! : '#e2e8f0';
      ctx.fillRect(14, -7, 3, 12);
      ctx.fillRect(20, -7, 3, 12);
    } else if (weaponId === 'fire_axe') {
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(25, 0);
      ctx.stroke();
      ctx.fillStyle = hasSkin ? skinColor! : '#dc2626';
      ctx.fillRect(17, -9, 10, 12);
      ctx.fillStyle = hasSkin ? skinGlow! : '#f8fafc';
      ctx.fillRect(18, -10, 8, 3);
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
        const offset = ((t * 45 + tooth * 5) % 18);
        ctx.fillRect(12 + offset, -5, 2.5, 2);
        ctx.fillRect(28 - offset, 3, 2.5, 2);
      }
    } else if (weaponId === 'stun_baton') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, -3, 15, 6);
      ctx.fillStyle = hasSkin ? skinColor! : '#38bdf8';
      ctx.fillRect(15, -3, 13, 6);
      // Electric arc crackle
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

  // Ranged Weapons: Recoil kickback + Reload tilt + Muzzle Flash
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
    ctx.fillRect(17, -2, 9, 4); // suppressor/barrel
    ctx.fillStyle = hasSkin ? skinGlow! : '#38bdf8';
    ctx.fillRect(8, 2, 4, 6); // mag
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
    // Pilot flame at tip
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
  }

  // Muzzle Flash Starburst right when shot fires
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

import { SkinItem } from './shop';

export function drawSkinAura(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  skin: SkinItem
): void {
  if (skin.id === 'default') return;
  const t = performance.now() * 0.001;
  const style = skin.aura ?? 'ring';
  const r = radius + 7;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = skin.glow;
  ctx.fillStyle = skin.glow;
  ctx.lineCap = 'round';

  // soft ground glow for every skin
  const g = ctx.createRadialGradient(0, 0, radius * 0.4, 0, 0, r + 12);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(1, skin.color + '55');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r + 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = skin.glow;

  if (style === 'ring') {
    ctx.globalAlpha = 0.65 + Math.sin(t * 8) * 0.25;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  } else if (style === 'flame') {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + t * 1.2;
      const h = 8 + Math.abs(Math.sin(t * 9 + i * 1.7)) * 12;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.18) * r, Math.sin(a - 0.18) * r);
      ctx.lineTo(Math.cos(a) * (r + h), Math.sin(a) * (r + h));
      ctx.lineTo(Math.cos(a + 0.18) * r, Math.sin(a + 0.18) * r);
      ctx.closePath();
      ctx.fill();
    }
  } else if (style === 'electric') {
    ctx.lineWidth = 1.8;
    for (let k = 0; k < 3; k++) {
      const a0 = t * 3 + k * 2.1 + Math.sin(t * 17 + k) * 0.4;
      ctx.globalAlpha = 0.5 + Math.random() * 0.5;
      ctx.beginPath();
      let rr = r - 2;
      ctx.moveTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
      for (let s = 1; s <= 4; s++) {
        rr = r + (s % 2 ? 10 : -2) + Math.random() * 4;
        const aa = a0 + s * 0.16;
        ctx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  } else if (style === 'orbit') {
    for (let i = 0; i < 3; i++) {
      const a = t * 3 + (i * Math.PI * 2) / 3;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (r + 3), Math.sin(a) * (r + 3), 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.arc(Math.cos(a - 0.35) * (r + 3), Math.sin(a - 0.35) * (r + 3), 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
    ctx.stroke();
  } else if (style === 'frost') {
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + t * 0.5;
      const h = 7 + Math.sin(t * 3 + i) * 3;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(Math.cos(a) * (r + h), Math.sin(a) * (r + h));
      ctx.stroke();
    }
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  } else if (style === 'sparkle') {
    for (let i = 0; i < 6; i++) {
      const a = t * 1.4 + i * 1.047;
      const rr = r + 2 + Math.sin(t * 4 + i) * 5;
      const sz = 2 + Math.abs(Math.sin(t * 5 + i * 2)) * 3;
      const sx = Math.cos(a) * rr;
      const sy = Math.sin(a) * rr;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.moveTo(sx - sz * 2, sy);
      ctx.lineTo(sx + sz * 2, sy);
      ctx.moveTo(sx, sy - sz * 2);
      ctx.lineTo(sx, sy + sz * 2);
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  } else if (style === 'void') {
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 6]);
    ctx.globalAlpha = 0.75;
    ctx.lineDashOffset = -t * 40;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineDashOffset = t * 55;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (style === 'rainbow') {
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2 + t * 2;
      ctx.strokeStyle = `hsl(${(i * 30 + t * 120) % 360}, 95%, 65%)`;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(0, 0, r, a0, a0 + 0.5);
      ctx.stroke();
    }
  } else if (style === 'bubbles') {
    for (let i = 0; i < 6; i++) {
      const ph = (t * 0.7 + i / 6) % 1;
      const a = i * 1.9 + t * 0.4;
      const rr = r - 2 + ph * 12;
      ctx.globalAlpha = (1 - ph) * 0.8;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 2 + ph * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

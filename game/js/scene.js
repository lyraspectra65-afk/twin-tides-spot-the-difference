// Twin Tides — picture rendering. Pure canvas 2D, no images, no network:
// every scene is drawn from the object list in levels.js, so picture A and
// picture B share one renderer and can only differ where a mutation says so.
import { W, H } from './levels.js';

const INK = 'rgba(23,35,59,0.55)';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function circle(ctx, x, y, r, fill) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + amt)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// ---------- backdrop: sky, celestial body, hills, ground ----------
export function drawBackdrop(ctx, level, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, level.sky[0]); sky.addColorStop(0.55, level.sky[1]); sky.addColorStop(1, level.sky[2]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

  const [cx, cy] = level.celestialXY;
  if (level.celestial === 'sun') {
    const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, 92);
    glow.addColorStop(0, 'rgba(255,236,170,0.95)'); glow.addColorStop(1, 'rgba(255,236,170,0)');
    ctx.fillStyle = glow; ctx.fillRect(cx - 96, cy - 96, 192, 192);
    circle(ctx, cx, cy, 30, '#fff3c4');
    circle(ctx, cx, cy, 24, '#ffe08a');
  } else {
    const glow = ctx.createRadialGradient(cx, cy, 6, cx, cy, 74);
    glow.addColorStop(0, 'rgba(220,230,255,0.55)'); glow.addColorStop(1, 'rgba(220,230,255,0)');
    ctx.fillStyle = glow; ctx.fillRect(cx - 78, cy - 78, 156, 156);
    circle(ctx, cx, cy, 23, '#f4f6ff');
    circle(ctx, cx - 7, cy - 5, 5, '#d9e0f2');
    circle(ctx, cx + 8, cy + 7, 4, '#d9e0f2');
    circle(ctx, cx + 3, cy - 11, 3, '#e3e9f7');
  }

  // Two hill ridges (fixed silhouettes — identical in both pictures).
  const ridge = (base, amp, color, phase) => {
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 14) {
      ctx.lineTo(x, base - Math.abs(Math.sin(x / 92 + phase)) * amp - Math.sin(x / 37 + phase) * 5);
    }
    ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  };
  ridge(272, 46, level.hill, level.seed % 5);
  ridge(300, 30, level.hill2, (level.seed % 7) + 2);

  // Ground / water band with a soft top edge and drifting sparkle lines.
  const g = ctx.createLinearGradient(0, 292, 0, H);
  g.addColorStop(0, level.ground); g.addColorStop(1, level.ground2);
  ctx.fillStyle = g; ctx.fillRect(0, 292, W, H - 292);
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  for (let i = 0; i < 26; i++) {
    const y = 306 + ((i * 37) % 104);
    const x = ((i * 83 + Math.sin(t / 900 + i) * 7) % (W + 60)) - 30;
    rr(ctx, x, y, 20 + (i % 4) * 9, 3, 2); ctx.fill();
  }
  // Foreground vignette strip grounds the front row of objects.
  const v = ctx.createLinearGradient(0, H - 46, 0, H);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,16,32,0.20)');
  ctx.fillStyle = v; ctx.fillRect(0, H - 46, W, 46);
}

// ---------- object painters (one per kind, all original) ----------
const PAINTERS = {
  cloud(ctx, o, t) {
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    const bob = Math.sin(t / 1400 + o.id) * 2.5;
    for (const [dx, dy, r] of [[-0.75, 0.16, 0.55], [-0.25, -0.14, 0.78], [0.32, -0.06, 0.66], [0.78, 0.18, 0.48]]) {
      ctx.beginPath(); ctx.arc(o.x + dx * o.s, o.y + bob + dy * o.s, r * o.s * 0.62, 0, Math.PI * 2); ctx.fill();
    }
    rr(ctx, o.x - o.s, o.y + bob + o.s * 0.02, o.s * 2, o.s * 0.42, o.s * 0.2); ctx.fill();
  },
  bird(ctx, o, t) {
    const flap = Math.sin(t / 190 + o.id * 2) * o.s * 0.34;
    ctx.strokeStyle = o.c; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(o.x - o.s, o.y + flap * 0.4);
    ctx.quadraticCurveTo(o.x - o.s * 0.45, o.y - o.s * 0.55 - flap, o.x, o.y);
    ctx.quadraticCurveTo(o.x + o.s * 0.45, o.y - o.s * 0.55 - flap, o.x + o.s, o.y + flap * 0.4);
    ctx.stroke();
    circle(ctx, o.x, o.y + 1, 3, o.c);
  },
  star(ctx, o, t) {
    const tw = 0.75 + Math.sin(t / 420 + o.id * 3) * 0.25;
    ctx.save(); ctx.translate(o.x, o.y); ctx.scale(tw, tw);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? o.s * 0.45 : o.s;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fillStyle = o.c; ctx.fill();
    ctx.restore();
  },
  firefly(ctx, o, t) {
    const a = 0.45 + Math.abs(Math.sin(t / 520 + o.id * 2.4)) * 0.55;
    const glow = ctx.createRadialGradient(o.x, o.y, 1, o.x, o.y, o.s * 2.6);
    glow.addColorStop(0, `rgba(255,233,122,${a})`); glow.addColorStop(1, 'rgba(255,233,122,0)');
    ctx.fillStyle = glow; ctx.fillRect(o.x - o.s * 3, o.y - o.s * 3, o.s * 6, o.s * 6);
    circle(ctx, o.x, o.y, o.s * 0.55, '#fff6b8');
  },
  firework(ctx, o, t) {
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + o.id;
      const r1 = o.s * 0.34, r2 = o.s * (0.82 + (i % 3) * 0.14);
      ctx.strokeStyle = i % 3 ? o.c : '#ffe9a3';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(o.x + Math.cos(a) * r1, o.y + Math.sin(a) * r1);
      ctx.lineTo(o.x + Math.cos(a) * r2, o.y + Math.sin(a) * r2 + 4);
      ctx.stroke();
      circle(ctx, o.x + Math.cos(a) * r2, o.y + Math.sin(a) * r2 + 4, 2.2, '#ffffff');
    }
    circle(ctx, o.x, o.y, 3.4, '#ffffff');
    void t;
  },
  kite(ctx, o, t) {
    const sway = Math.sin(t / 800 + o.id) * 4;
    ctx.save(); ctx.translate(o.x + sway, o.y); ctx.rotate(o.flip * 0.16);
    ctx.beginPath();
    ctx.moveTo(0, -o.s); ctx.lineTo(o.s * 0.72, 0); ctx.lineTo(0, o.s * 1.15); ctx.lineTo(-o.s * 0.72, 0);
    ctx.closePath(); ctx.fillStyle = o.c; ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -o.s); ctx.lineTo(o.s * 0.72, 0); ctx.lineTo(0, 0); ctx.closePath();
    ctx.fillStyle = shade(o.c, 42); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(23,35,59,0.5)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(o.x + sway, o.y + o.s * 1.1);
    ctx.quadraticCurveTo(o.x + sway - o.flip * 16, o.y + o.s * 2.1, o.x - o.flip * 26, o.y + o.s * 3.1);
    ctx.stroke();
    for (let i = 1; i <= 3; i++) {
      circle(ctx, o.x + sway - o.flip * i * 8, o.y + o.s * (1.1 + i * 0.62), 3.2, i % 2 ? '#f2b234' : o.c);
    }
  },
  balloon(ctx, o, t) {
    const bob = Math.sin(t / 950 + o.id * 1.7) * 4;
    const y = o.y + bob;
    ctx.beginPath(); ctx.ellipse(o.x, y, o.s * 0.82, o.s, 0, 0, Math.PI * 2);
    ctx.fillStyle = o.c; ctx.fill();
    ctx.beginPath(); ctx.ellipse(o.x - o.s * 0.3, y - o.s * 0.36, o.s * 0.26, o.s * 0.4, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(o.x - 4, y + o.s); ctx.lineTo(o.x + 4, y + o.s); ctx.lineTo(o.x, y + o.s + 7);
    ctx.closePath(); ctx.fillStyle = shade(o.c, -36); ctx.fill();
    ctx.strokeStyle = 'rgba(23,35,59,0.55)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(o.x, y + o.s + 7);
    ctx.quadraticCurveTo(o.x + o.flip * 9, y + o.s + 26, o.x + o.flip * 3, y + o.s + 44); ctx.stroke();
  },
  house(ctx, o) {
    const w = o.s * 1.7, h = o.s * 1.25, x = o.x - w / 2, y = o.y - h / 2;
    ctx.fillStyle = 'rgba(23,35,59,0.18)';
    ctx.beginPath(); ctx.ellipse(o.x, y + h + 5, w * 0.56, 6, 0, 0, Math.PI * 2); ctx.fill();
    rr(ctx, x, y, w, h, 4); ctx.fillStyle = o.c; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    // Roof (c2) with a chimney on one side — flip moves the chimney.
    ctx.beginPath();
    ctx.moveTo(x - 7, y + 3); ctx.lineTo(o.x, y - o.s * 0.72); ctx.lineTo(x + w + 7, y + 3); ctx.closePath();
    ctx.fillStyle = o.c2; ctx.fill(); ctx.stroke();
    rr(ctx, o.x + o.flip * w * 0.26 - 5, y - o.s * 0.66, 10, o.s * 0.5, 2);
    ctx.fillStyle = shade(o.c2, -30); ctx.fill();
    // Door + windows; variant changes which windows are lit.
    rr(ctx, o.x - 8, y + h - o.s * 0.62, 16, o.s * 0.62, 6);
    ctx.fillStyle = shade(o.c2, -12); ctx.fill();
    circle(ctx, o.x + 4.5, y + h - o.s * 0.3, 2, '#ffe9a3');
    const win = (wx, lit) => {
      rr(ctx, wx - 8, y + h * 0.24, 16, 16, 3);
      ctx.fillStyle = lit ? '#ffe9a3' : '#9fc6d8'; ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(wx, y + h * 0.24); ctx.lineTo(wx, y + h * 0.24 + 16); ctx.stroke();
    };
    win(x + w * 0.24, o.variant !== 1);
    win(x + w * 0.76, o.variant !== 2);
    if (o.variant === 0) circle(ctx, o.x, y - o.s * 0.3, 5.5, '#ffe9a3');
  },
  cabin(ctx, o) {
    PAINTERS.house(ctx, { ...o, c: '#c98f5a' });
    ctx.strokeStyle = 'rgba(90,55,25,0.55)'; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      const y = o.y - o.s * 0.62 + i * o.s * 0.31;
      ctx.beginPath(); ctx.moveTo(o.x - o.s * 0.82, y); ctx.lineTo(o.x + o.s * 0.82, y); ctx.stroke();
    }
  },
  stall(ctx, o) {
    const w = o.s * 1.85, x = o.x - w / 2, top = o.y - o.s * 0.95;
    ctx.fillStyle = 'rgba(23,35,59,0.18)';
    ctx.beginPath(); ctx.ellipse(o.x, o.y + o.s * 0.72, w * 0.55, 6, 0, 0, Math.PI * 2); ctx.fill();
    rr(ctx, x + 4, o.y - o.s * 0.1, w - 8, o.s * 0.8, 4); ctx.fillStyle = '#a9743f'; ctx.fill();
    // Goods on the counter — variant swaps the fruit colours.
    const goods = o.variant === 0 ? ['#e4572e', '#f2b234', '#1d9e75']
      : o.variant === 1 ? ['#b23a5e', '#8c4a8f', '#e56ba1'] : ['#4361a8', '#128091', '#7fd1c8'];
    for (let i = 0; i < 6; i++) circle(ctx, x + 14 + i * (w - 28) / 5, o.y - o.s * 0.16, 6.5, goods[i % 3]);
    ctx.fillStyle = '#7c5228';
    ctx.fillRect(x + 3, top + o.s * 0.42, 5, o.s * 1.2);
    ctx.fillRect(x + w - 8, top + o.s * 0.42, 5, o.s * 1.2);
    // Striped awning in the stall colour + white; flip mirrors the scallops.
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : o.c;
      const sx = x - 4 + i * (w + 8) / 6;
      ctx.beginPath();
      ctx.moveTo(sx, top + o.s * 0.5); ctx.lineTo(sx + (w + 8) / 6, top + o.s * 0.5);
      ctx.lineTo(sx + (w + 8) / 6 - o.flip * 4, top); ctx.lineTo(sx - o.flip * 4, top);
      ctx.closePath(); ctx.fill();
      circle(ctx, sx + (w + 8) / 12, top + o.s * 0.5, (w + 8) / 12, ctx.fillStyle);
    }
  },
  lighthouse(ctx, o, t) {
    const h = o.s * 2.5, w = o.s * 0.92, x = o.x - w / 2, y = o.y - h / 2;
    const beam = 0.10 + Math.abs(Math.sin(t / 1600)) * 0.13;
    ctx.beginPath();
    ctx.moveTo(o.x, y + 12); ctx.lineTo(o.x + o.flip * 118, y - 16); ctx.lineTo(o.x + o.flip * 118, y + 44);
    ctx.closePath(); ctx.fillStyle = `rgba(255,233,163,${beam})`; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, y + h); ctx.lineTo(x + w * 0.16, y + 16); ctx.lineTo(x + w * 0.84, y + 16); ctx.lineTo(x + w, y + h);
    ctx.closePath(); ctx.fillStyle = o.c; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = o.variant === 1 ? '#128091' : '#e4572e';
    for (let i = 0; i < 3; i++) ctx.fillRect(x - 2, y + 34 + i * h * 0.27, w + 4, h * 0.14);
    ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    rr(ctx, x + w * 0.08, y, w * 0.84, 18, 4); ctx.fillStyle = '#33415e'; ctx.fill();
    circle(ctx, o.x, y + 9, 6.5, '#ffe9a3');
    ctx.beginPath(); ctx.moveTo(x, y + 1); ctx.lineTo(o.x, y - 13); ctx.lineTo(x + w, y + 1); ctx.closePath();
    ctx.fillStyle = '#e4572e'; ctx.fill();
    rr(ctx, o.x - 5, y + h - 20, 10, 20, 4); ctx.fillStyle = '#33415e'; ctx.fill();
  },
  dome(ctx, o) {
    const w = o.s * 1.8, x = o.x - w / 2, base = o.y + o.s * 0.72;
    ctx.fillStyle = 'rgba(23,35,59,0.25)';
    ctx.beginPath(); ctx.ellipse(o.x, base + 5, w * 0.56, 6, 0, 0, Math.PI * 2); ctx.fill();
    rr(ctx, x, o.y, w, o.s * 0.72, 4); ctx.fillStyle = '#e8ecf6'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(o.x, o.y + 2, w * 0.46, Math.PI, 0); ctx.closePath();
    ctx.fillStyle = o.c; ctx.fill(); ctx.stroke();
    // Telescope slit; variant opens/closes it and moves the scope.
    ctx.save();
    ctx.beginPath(); ctx.arc(o.x, o.y + 2, w * 0.46, Math.PI, 0); ctx.closePath(); ctx.clip();
    ctx.fillStyle = '#22304a';
    ctx.fillRect(o.x + (o.variant === 0 ? -7 : o.variant === 1 ? 8 : -22), o.y - w * 0.5, 13, w * 0.52);
    ctx.restore();
    ctx.strokeStyle = '#f2b234'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(o.x, o.y - 4);
    ctx.lineTo(o.x + (o.variant === 1 ? 30 : -30), o.y - o.s * 0.95); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      rr(ctx, x + 10 + i * (w - 30) / 2, o.y + o.s * 0.3, 11, 13, 3);
      ctx.fillStyle = '#ffe9a3'; ctx.fill();
    }
  },
  tree(ctx, o) {
    ctx.fillStyle = 'rgba(23,35,59,0.16)';
    ctx.beginPath(); ctx.ellipse(o.x, o.y + o.s * 1.06, o.s * 0.72, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7c5228';
    rr(ctx, o.x - 4.5, o.y + o.s * 0.28, 9, o.s * 0.8, 4); ctx.fill();
    const blobs = [[0, -0.42, 0.78], [-0.52, 0.02, 0.58], [0.52, 0.02, 0.58], [0, 0.14, 0.66]];
    blobs.forEach(([dx, dy, r], i) => circle(ctx, o.x + dx * o.s, o.y + dy * o.s, r * o.s, shade(o.c, i * 9 - 8)));
    // Fruit dots; variant changes how many hang on the tree.
    const fruit = [[-0.4, -0.3], [0.34, -0.52], [0.08, -0.05], [-0.58, 0.16], [0.6, 0.2], [-0.12, -0.72]];
    const count = [6, 3, 0][o.variant] ?? 6;
    for (let i = 0; i < count; i++) circle(ctx, o.x + fruit[i][0] * o.s, o.y + fruit[i][1] * o.s, 4.4, '#e4572e');
  },
  pine(ctx, o) {
    ctx.fillStyle = 'rgba(23,35,59,0.18)';
    ctx.beginPath(); ctx.ellipse(o.x, o.y + o.s * 1.02, o.s * 0.6, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6b4525'; rr(ctx, o.x - 4, o.y + o.s * 0.62, 8, o.s * 0.42, 3); ctx.fill();
    for (let i = 0; i < 3; i++) {
      const wTier = o.s * (1.25 - i * 0.3), yTop = o.y - o.s * 1.05 + i * o.s * 0.52;
      ctx.beginPath();
      ctx.moveTo(o.x - wTier / 2, yTop + o.s * 0.72);
      ctx.lineTo(o.x, yTop); ctx.lineTo(o.x + wTier / 2, yTop + o.s * 0.72);
      ctx.quadraticCurveTo(o.x, yTop + o.s * 0.5, o.x - wTier / 2, yTop + o.s * 0.72);
      ctx.closePath(); ctx.fillStyle = shade(o.c, i * 13 - 10); ctx.fill();
    }
  },
  boat(ctx, o, t) {
    const bob = Math.sin(t / 780 + o.id * 2.1) * 2.6;
    const y = o.y + bob;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(o.x - o.s * 0.95, y + o.s * 0.62); ctx.lineTo(o.x + o.s * 0.95, y + o.s * 0.62); ctx.stroke();
    // Hull
    ctx.beginPath();
    ctx.moveTo(o.x - o.s * 0.95, y + o.s * 0.18);
    ctx.lineTo(o.x + o.s * 0.95, y + o.s * 0.18);
    ctx.lineTo(o.x + o.s * 0.62, y + o.s * 0.58);
    ctx.lineTo(o.x - o.s * 0.62, y + o.s * 0.58);
    ctx.closePath(); ctx.fillStyle = o.c2; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
    // Mast + sails; flip points the boat the other way, variant stripes sail.
    ctx.strokeStyle = '#6b4525'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(o.x, y + o.s * 0.2); ctx.lineTo(o.x, y - o.s * 1.18); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(o.x + o.flip * 3, y - o.s * 1.14);
    ctx.quadraticCurveTo(o.x + o.flip * o.s * 0.78, y - o.s * 0.55, o.x + o.flip * 3, y + o.s * 0.12);
    ctx.closePath(); ctx.fillStyle = o.c; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
    if (o.variant !== 2) {
      ctx.save(); ctx.clip();
      ctx.fillStyle = o.variant === 0 ? '#e4572e' : '#128091';
      ctx.fillRect(o.x - o.s, y - o.s * 0.72, o.s * 2, o.s * 0.24);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.moveTo(o.x - o.flip * 3, y - o.s * 0.98);
    ctx.quadraticCurveTo(o.x - o.flip * o.s * 0.52, y - o.s * 0.5, o.x - o.flip * 3, y + o.s * 0.12);
    ctx.closePath(); ctx.fillStyle = shade(o.c, -16); ctx.fill(); ctx.stroke();
    // Pennant flag
    ctx.beginPath();
    ctx.moveTo(o.x, y - o.s * 1.18); ctx.lineTo(o.x + o.flip * 17, y - o.s * 1.08); ctx.lineTo(o.x, y - o.s * 0.97);
    ctx.closePath(); ctx.fillStyle = '#f2b234'; ctx.fill();
  },
  buoy(ctx, o, t) {
    const bob = Math.sin(t / 640 + o.id) * 2.4;
    ctx.beginPath();
    ctx.moveTo(o.x - o.s * 0.7, o.y + bob + o.s * 0.6);
    ctx.lineTo(o.x, o.y + bob - o.s);
    ctx.lineTo(o.x + o.s * 0.7, o.y + bob + o.s * 0.6);
    ctx.closePath(); ctx.fillStyle = o.c; ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = '#ffffff';
    ctx.fillRect(o.x - o.s, o.y + bob - o.s * 0.12, o.s * 2, o.s * 0.34); ctx.restore();
    circle(ctx, o.x, o.y + bob - o.s - 3, 3.6, '#ffe9a3');
  },
  crate(ctx, o) {
    rr(ctx, o.x - o.s * 0.72, o.y - o.s * 0.72, o.s * 1.44, o.s * 1.44, 3);
    ctx.fillStyle = o.c; ctx.fill(); ctx.strokeStyle = 'rgba(90,55,25,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(o.x - o.s * 0.72, o.y - o.s * 0.72); ctx.lineTo(o.x + o.s * 0.72, o.y + o.s * 0.72);
    ctx.moveTo(o.x + o.s * 0.72, o.y - o.s * 0.72); ctx.lineTo(o.x - o.s * 0.72, o.y + o.s * 0.72);
    ctx.stroke();
  },
  barrel(ctx, o) {
    ctx.beginPath(); ctx.ellipse(o.x, o.y, o.s * 0.66, o.s * 0.86, 0, 0, Math.PI * 2);
    ctx.fillStyle = o.c; ctx.fill(); ctx.strokeStyle = 'rgba(70,42,18,0.65)'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(o.x, o.y - o.s * 0.8, o.s * 0.56, o.s * 0.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = shade(o.c, 26); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#4a4a55'; ctx.lineWidth = 3;
    for (const dy of [-0.38, 0.3]) {
      ctx.beginPath(); ctx.ellipse(o.x, o.y + o.s * dy, o.s * 0.67, o.s * 0.2, 0, 0.15, Math.PI - 0.15); ctx.stroke();
    }
  },
  flowerbed(ctx, o) {
    ctx.beginPath(); ctx.ellipse(o.x, o.y + o.s * 0.34, o.s * 1.05, o.s * 0.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#5d4630'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(o.x, o.y + o.s * 0.22, o.s * 0.98, o.s * 0.38, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3f7a3a'; ctx.fill();
    const spots = [[-0.72, 0.05], [-0.38, -0.18], [0, 0.08], [0.4, -0.16], [0.74, 0.06], [-0.18, 0.28], [0.24, 0.3]];
    const count = [7, 4, 5][o.variant] ?? 7;
    spots.slice(0, count).forEach(([dx, dy], i) => {
      PAINTERS.flower(ctx, { ...o, x: o.x + dx * o.s, y: o.y + dy * o.s, s: 9.5, c: i % 2 ? '#ffffff' : o.c }, 0);
    });
  },
  flower(ctx, o) {
    ctx.strokeStyle = '#2e7d46'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(o.x, o.y + o.s * 1.15);
    ctx.quadraticCurveTo(o.x + 3, o.y + o.s * 0.5, o.x, o.y + o.s * 0.18); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(o.x + o.s * 0.42, o.y + o.s * 0.78, o.s * 0.42, o.s * 0.2, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = '#3fa34d'; ctx.fill();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      circle(ctx, o.x + Math.cos(a) * o.s * 0.52, o.y + Math.sin(a) * o.s * 0.52, o.s * 0.46, o.c);
    }
    circle(ctx, o.x, o.y, o.s * 0.4, '#f2b234');
  },
  mushroom(ctx, o) {
    ctx.fillStyle = '#f6ead2';
    rr(ctx, o.x - o.s * 0.3, o.y - o.s * 0.1, o.s * 0.6, o.s * 0.95, o.s * 0.26); ctx.fill();
    ctx.beginPath(); ctx.arc(o.x, o.y - o.s * 0.05, o.s * 0.95, Math.PI, 0); ctx.closePath();
    ctx.fillStyle = o.c; ctx.fill();
    circle(ctx, o.x - o.s * 0.42, o.y - o.s * 0.52, o.s * 0.17, '#ffffff');
    circle(ctx, o.x + o.s * 0.3, o.y - o.s * 0.72, o.s * 0.14, '#ffffff');
    circle(ctx, o.x + o.s * 0.55, o.y - o.s * 0.3, o.s * 0.11, '#ffffff');
  },
  rock(ctx, o) {
    ctx.beginPath();
    ctx.moveTo(o.x - o.s, o.y + o.s * 0.55);
    ctx.lineTo(o.x - o.s * 0.55, o.y - o.s * 0.4);
    ctx.lineTo(o.x + o.s * 0.1, o.y - o.s * 0.78);
    ctx.lineTo(o.x + o.s * 0.78, o.y - o.s * 0.25);
    ctx.lineTo(o.x + o.s, o.y + o.s * 0.55);
    ctx.closePath(); ctx.fillStyle = o.c; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(o.x - o.s * 0.55, o.y - o.s * 0.4);
    ctx.lineTo(o.x + o.s * 0.1, o.y - o.s * 0.78);
    ctx.lineTo(o.x + o.s * 0.2, o.y + o.s * 0.55);
    ctx.lineTo(o.x - o.s * 0.3, o.y + o.s * 0.55);
    ctx.closePath(); ctx.fillStyle = shade(o.c, 24); ctx.fill();
  },
  bench(ctx, o) {
    ctx.fillStyle = o.c;
    rr(ctx, o.x - o.s, o.y - o.s * 0.52, o.s * 2, o.s * 0.24, 4); ctx.fill();
    rr(ctx, o.x - o.s, o.y - o.s * 0.14, o.s * 2, o.s * 0.24, 4); ctx.fill();
    rr(ctx, o.x - o.s * 1.04, o.y + o.s * 0.26, o.s * 2.08, o.s * 0.26, 4);
    ctx.fillStyle = shade(o.c, 18); ctx.fill();
    ctx.fillStyle = '#3c4457';
    ctx.fillRect(o.x - o.s * 0.88, o.y + o.s * 0.5, 6, o.s * 0.52);
    ctx.fillRect(o.x + o.s * 0.88 - 6, o.y + o.s * 0.5, 6, o.s * 0.52);
    ctx.fillRect(o.x + o.flip * o.s * 0.88 - 3, o.y - o.s * 0.52, 6, o.s * 0.8);
  },
  lamp(ctx, o, t) {
    const flicker = 0.85 + Math.sin(t / 300 + o.id * 5) * 0.1;
    const glow = ctx.createRadialGradient(o.x, o.y - o.s * 1.5, 2, o.x, o.y - o.s * 1.5, o.s * 2.7);
    glow.addColorStop(0, `rgba(255,214,120,${0.55 * flicker})`); glow.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(o.x - o.s * 3, o.y - o.s * 4.4, o.s * 6, o.s * 6);
    ctx.strokeStyle = '#2c3750'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(o.x, o.y + o.s * 1.15); ctx.lineTo(o.x, o.y - o.s * 1.28); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(o.x - 9, o.y + o.s * 1.18); ctx.lineTo(o.x + 9, o.y + o.s * 1.18); ctx.stroke();
    rr(ctx, o.x - o.s * 0.52, o.y - o.s * 2.05, o.s * 1.04, o.s * 1.15, 6);
    ctx.fillStyle = o.c; ctx.fill(); ctx.strokeStyle = '#2c3750'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(o.x - o.s * 0.68, o.y - o.s * 2.02); ctx.lineTo(o.x, o.y - o.s * 2.52); ctx.lineTo(o.x + o.s * 0.68, o.y - o.s * 2.02);
    ctx.closePath(); ctx.fillStyle = '#2c3750'; ctx.fill();
    circle(ctx, o.x, o.y - o.s * 1.48, o.s * 0.3, '#fff6d8');
  },
};

// Draw one full picture. `marks` are found differences (rings on both
// pictures), `fx` carries transient feedback (wrong X, hint pulse, cursor).
export function drawPicture(ctx, level, objects, marks, fx, t) {
  ctx.clearRect(0, 0, W, H);
  drawBackdrop(ctx, level, t);
  const order = { sky: 0, skyline: 1, ground: 2, fore: 3 };
  [...objects].sort((a, b) => order[a.band] - order[b.band] || a.y - b.y)
    .forEach((o) => PAINTERS[o.kind]?.(ctx, o, t));

  for (const m of marks) {
    const pop = Math.min(1, (t - m.at) / 260);
    const r = m.radius * (0.55 + 0.45 * pop) + Math.sin(Math.min(1, pop) * Math.PI) * 5;
    ctx.beginPath(); ctx.arc(m.x, m.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 7; ctx.stroke();
    ctx.strokeStyle = '#1d9e75'; ctx.lineWidth = 4; ctx.stroke();
    // Check badge at the ring's top-right.
    const bx = m.x + r * 0.72, by = m.y - r * 0.72;
    circle(ctx, bx, by, 11, '#1d9e75');
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(bx - 5, by); ctx.lineTo(bx - 1.5, by + 4); ctx.lineTo(bx + 5.5, by - 4); ctx.stroke();
  }

  if (fx.hint && t - fx.hint.at < 2400) {
    const age = (t - fx.hint.at) / 2400;
    const r = 16 + age * 62;
    ctx.beginPath(); ctx.arc(fx.hint.x, fx.hint.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(242,178,52,${0.95 - age * 0.8})`; ctx.lineWidth = 5; ctx.stroke();
    ctx.beginPath(); ctx.arc(fx.hint.x, fx.hint.y, Math.max(6, r * 0.55), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(228,87,46,${0.9 - age * 0.75})`; ctx.lineWidth = 3.4; ctx.stroke();
  }
  if (fx.wrong && t - fx.wrong.at < 620) {
    const { x, y } = fx.wrong;
    const s = 15 + Math.sin((t - fx.wrong.at) / 620 * Math.PI) * 5;
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - s, y - s); ctx.lineTo(x + s, y + s);
    ctx.moveTo(x + s, y - s); ctx.lineTo(x - s, y + s); ctx.stroke();
    ctx.strokeStyle = '#d93b3b'; ctx.lineWidth = 4.6; ctx.stroke();
  }
  if (fx.cursor) {
    const { x, y } = fx.cursor;
    ctx.beginPath(); ctx.arc(x, y, 21, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = '#128091'; ctx.lineWidth = 2.8; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 29, y); ctx.lineTo(x - 14, y); ctx.moveTo(x + 14, y); ctx.lineTo(x + 29, y);
    ctx.moveTo(x, y - 29); ctx.lineTo(x, y - 14); ctx.moveTo(x, y + 14); ctx.lineTo(x, y + 29);
    ctx.stroke();
  }
  if (fx.dim) {
    ctx.fillStyle = 'rgba(16,22,40,0.45)'; ctx.fillRect(0, 0, W, H);
  }
}

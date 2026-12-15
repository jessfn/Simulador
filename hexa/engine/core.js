// HEXA engine — utilidades, partículas deterministas y efectos visuales.
// Todo es función pura de t (segundos): el render puede saltar a cualquier cuadro.
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const pulse = (a, b, c, d, x) => sm(a, b, x) * (1 - sm(c, d, x)); // sube a-b, baja c-d
const EASE = {
  lin: t => t, out: t => 1 - Math.pow(1 - t, 3), in: t => t * t * t,
  io: t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  back: t => { const c = 2.70158; return 1 + c * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2); },
  elastic: t => (t === 0 || t === 1 ? t : Math.pow(2, -9 * t) * Math.sin((t * 10 - .75) * (TAU / 3)) + 1),
  pow: t => t * t,
};
function rng(seed) { // mulberry32
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = n => { const r = rng(Math.floor(n) + 1013); r(); return r(); };
function noise(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u) * 2 - 1; }
// Interpolación por keyframes: tr = [[t, v, easeName?], ...]
function K(tr, t, def = 0) {
  if (!tr || !tr.length) return def;
  if (t <= tr[0][0]) return tr[0][1];
  for (let i = 1; i < tr.length; i++) {
    if (t <= tr[i][0]) {
      const [t0, v0] = tr[i - 1], [t1, v1, e] = tr[i];
      return lerp(v0, v1, (EASE[e || 'io'])((t - t0) / (t1 - t0)));
    }
  }
  return tr[tr.length - 1][1];
}
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ---------- efectos ----------
function glow(ctx, x, y, r, col, a = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, a)); g.addColorStop(.35, rgba(col, a * .35)); g.addColorStop(1, rgba(col, 0));
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
}
function hexPath(ctx, x, y, r, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) { const a = rot + i * TAU / 6; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); }
  ctx.closePath();
}
// Partículas sin estado: nacen a ritmo fijo, posición analítica.
function particles(ctx, o, t) {
  // o: {t0,t1,rate,life,seed, pos:(i,birth,r)=>[x,y], vel:(r)=>[vx,vy], g, size:[a,b], col, shape}
  const t1 = Math.min(t, o.t1 ?? 1e9);
  const iMin = Math.max(0, Math.floor((t - o.life - o.t0) * o.rate)), iMax = Math.floor((t1 - o.t0) * o.rate);
  ctx.save(); ctx.globalCompositeOperation = o.comp || 'lighter';
  for (let i = iMin; i <= iMax; i++) {
    const b = o.t0 + i / o.rate, age = t - b; if (age < 0 || age > o.life) continue;
    const r = rng(o.seed * 7919 + i), u = age / o.life;
    const [px, py] = o.pos ? o.pos(i, b, r) : [0, 0];
    const [vx, vy] = o.vel ? o.vel(r) : [0, 0];
    const x = px + vx * age, y = py + vy * age + .5 * (o.g || 0) * age * age;
    const s = lerp(o.size[0], o.size[1], r()) * (o.shrink === false ? 1 : (1 - u * .8));
    const a = (o.alpha ?? 1) * (1 - u) * Math.min(1, age * 8);
    ctx.fillStyle = rgba(o.col(r, u), a);
    if (o.shape === 'hex') { hexPath(ctx, x, y, s, r() * 6); ctx.fill(); }
    else if (o.shape === 'streak') { ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = s * .6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - vx * .035, y - (vy + (o.g || 0) * age) * .035); ctx.stroke(); }
    else { ctx.beginPath(); ctx.arc(x, y, Math.max(.2, s), 0, TAU); ctx.fill(); }
  }
  ctx.restore();
}
function bolt(ctx, x0, y0, x1, y1, seed, col, w = 3, jag = 22, segs = 10) {
  const r = rng(seed), pts = [[x0, y0]];
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  for (let i = 1; i < segs; i++) { const u = i / segs, o = (r() - .5) * jag * Math.sin(u * Math.PI); pts.push([x0 + dx * u + nx * o, y0 + dy * u + ny * o]); }
  pts.push([x1, y1]);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const [lw, a, c] of [[w * 5, .18, col], [w * 2.2, .45, col], [w * .8, 1, [255, 240, 220]]]) {
    ctx.strokeStyle = rgba(c, a); ctx.lineWidth = lw; ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1])); ctx.stroke();
  }
  ctx.restore();
}
function ring(ctx, x, y, r, w, col, a = 1) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(col, a); ctx.lineWidth = w;
  ctx.shadowColor = rgba(col, a); ctx.shadowBlur = w * 3; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU); ctx.stroke(); ctx.restore();
}
// Hexágono rúnico: aro con muescas y runas internas (símbolo del poder Hexa)
function hexSigil(ctx, x, y, r, rot, col, a = 1, t = 0) {
  ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter';
  ctx.shadowColor = rgba(col, a); ctx.shadowBlur = r * .25; ctx.lineJoin = 'round';
  ctx.strokeStyle = rgba(col, a); ctx.lineWidth = Math.max(1.2, r * .035);
  hexPath(ctx, 0, 0, r, rot); ctx.stroke();
  ctx.lineWidth = Math.max(1, r * .02); hexPath(ctx, 0, 0, r * .8, -rot * .7 + .5); ctx.stroke();
  hexPath(ctx, 0, 0, r * .52, rot * 1.3); ctx.stroke();
  for (let i = 0; i < 6; i++) { // runas
    const ang = rot + i * TAU / 6, c = Math.cos(ang), s = Math.sin(ang);
    ctx.beginPath(); ctx.moveTo(c * r * .52, s * r * .52); ctx.lineTo(c * r * .8, s * r * .8); ctx.stroke();
    ctx.beginPath(); ctx.arc(c * r * 1.08, s * r * 1.08, r * .035, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(c * r * .66, s * r * .66); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(-r * .04, -r * .07); ctx.lineTo(r * .05, 0); ctx.lineTo(-r * .04, r * .07); ctx.stroke(); ctx.restore();
  }
  ctx.beginPath(); ctx.arc(0, 0, r * .1 * (1 + .25 * Math.sin(t * 6)), 0, TAU); ctx.fill();
  ctx.restore();
}
// Domo de panales (escudo)
function honeycomb(ctx, x, y, R, col, a, t, hitX = 0, hitY = 0, hitT = -9) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.clip();
  const s = 26, h = s * Math.sqrt(3);
  for (let row = -12; row < 12; row++) for (let c = -12; c < 12; c++) {
    const cx = x + c * s * 1.5, cy = y + row * h + (c & 1 ? h / 2 : 0);
    const d = Math.hypot(cx - x, cy - y); if (d > R + s) continue;
    const wave = Math.max(0, 1 - Math.abs(Math.hypot(cx - hitX, cy - hitY) - (t - hitT) * 700) / 90) * (t - hitT > 0 && t - hitT < .9 ? 1 : 0);
    const base = .16 + .12 * Math.sin(d * .03 - t * 4);
    ctx.strokeStyle = rgba(col, a * (base + wave * 1.2)); ctx.fillStyle = rgba(col, a * (base * .25 + wave * .5));
    hexPath(ctx, cx, cy, s * .92, 0); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  const g = ctx.createRadialGradient(x, y, R * .6, x, y, R);
  g.addColorStop(0, rgba(col, 0)); g.addColorStop(1, rgba(col, a * .5));
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill(); ctx.restore();
  ring(ctx, x, y, R, 4, col, a);
}

// ---------- posproceso ----------
const PP = {};
function ppInit(W, H) {
  PP.W = W; PP.H = H;
  PP.small = Object.assign(document.createElement('canvas'), { width: W / 4, height: H / 4 });
  PP.strk = Object.assign(document.createElement('canvas'), { width: 20, height: H / 4 });
  PP.tmp = Object.assign(document.createElement('canvas'), { width: W, height: H });
  PP.grain = [];
  for (let k = 0; k < 4; k++) {
    const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), x = c.getContext('2d');
    const id = x.createImageData(256, 256), r = rng(k + 5);
    for (let i = 0; i < id.data.length; i += 4) { const v = r() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
    x.putImageData(id, 0, 0); PP.grain.push(c);
  }
  PP.vig = ((() => {
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d');
    const g = x.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, H * .95);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.72)'); x.fillStyle = g; x.fillRect(0, 0, W, H); return c;
  })());
}
function postprocess(ctx, o) {
  const { W, H } = PP, cv = ctx.canvas;
  // bloom barato: copia reducida desenfocada sumada encima
  const sx = PP.small.getContext('2d');
  sx.clearRect(0, 0, W / 4, H / 4); sx.filter = 'brightness(1.15) contrast(1.25) saturate(1.3)'; sx.drawImage(cv, 0, 0, W / 4, H / 4); sx.filter = 'none';
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = o.bloom ?? .5; ctx.filter = 'blur(10px)'; ctx.drawImage(PP.small, 0, 0, W, H);
  ctx.filter = 'blur(26px)'; ctx.globalAlpha = (o.bloom ?? .5) * .6; ctx.drawImage(PP.small, 0, 0, W, H); ctx.restore();
  // destello anamórfico horizontal (sólo altas luces)
  const kx = PP.strk.getContext('2d'); kx.clearRect(0, 0, 20, H / 4); kx.filter = 'brightness(.55) contrast(2.6)'; kx.drawImage(PP.small, 0, 0, 20, H / 4); kx.filter = 'none';
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = o.streak ?? .55; ctx.filter = 'blur(3px)'; ctx.drawImage(PP.strk, 0, 0, W, H); ctx.restore();
  // aberración cromática en impactos
  if (o.aberr > .5) {
    const t = PP.tmp.getContext('2d'); t.clearRect(0, 0, W, H); t.drawImage(cv, 0, 0);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .35;
    ctx.drawImage(PP.tmp, o.aberr, 0); ctx.drawImage(PP.tmp, -o.aberr, 0); ctx.restore();
  }
  // viñeta, grano, tinte
  ctx.drawImage(PP.vig, 0, 0);
  ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .1;
  const gi = o.frame % 4; ctx.fillStyle = ctx.createPattern(PP.grain[gi], 'repeat'); ctx.translate((o.frame * 37) % 256, (o.frame * 91) % 256); ctx.fillRect(-256, -256, W + 512, H + 512); ctx.restore();
  if (o.tint) { ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = rgba(o.tint, o.tintA ?? .25); ctx.fillRect(0, 0, W, H); ctx.restore(); }
  // franjas cine
  ctx.fillStyle = '#000'; const bar = o.bars ?? 0; if (bar > 0) { ctx.fillRect(0, 0, W, bar); ctx.fillRect(0, H - bar, W, bar); }
}

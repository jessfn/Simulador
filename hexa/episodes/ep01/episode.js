// HEXA · Capítulo 1 "El Despertar" — formato vertical 9:16 (720x1280 lógicos)
const SW = 720, SH = 1280, FPS = 24;
let TL, VM, MAN, LOGO, cv, cx;
const ORANGE = [255, 110, 40], RED = [255, 50, 40];
POSES.walkLook = { lean: .07, brow: .4, eyeW: .3, lookX: .95, smile: -.1 };
POSES.phoneWorry = Object.assign({}, POSES.phone, { brow: .9, sad: .9, eyeW: .5, smile: -.3 });

const PK = [
  [10.4, 'walk'], [14.2, 'walk'], [15.0, 'idle'], [15.4, 'idle'], [16.0, 'phone', 'out'], [18.2, 'phone'], [19.0, 'phoneWorry'], [21.8, 'phoneWorry'], [22.4, 'phone'], [24.6, 'phoneDown'], [25.4, 'walk'],
  [27.4, 'walk'], [29.0, 'walkLook'], [31.0, 'walkLook'], [31.6, 'curious'], [33.4, 'curious'], [34.0, 'walkLook'], [34.9, 'reach'], [36.3, 'reach'], [36.4, 'hurt', 'out'], [37.2, 'hurt'], [37.9, 'shock'], [38.9, 'dizzy'], [41.0, 'dizzy'], [41.95, 'faint', 'in'], [46.5, 'faint'], [47.4, 'wake', 'out'], [48.7, 'power'], [54.8, 'power'], [55.8, 'shield', 'out'], [58.6, 'shield'],
];
function makePath(keys, anchorT, anchorX) {
  const dt = 1 / 96, N = Math.ceil(100 / dt), cum = new Float32Array(N + 1);
  for (let i = 1; i <= N; i++) cum[i] = cum[i - 1] + K(keys, i * dt) * dt;
  const f = t => { const u = clamp(t, 0, 99.9) / dt, i = Math.floor(u); return lerp(cum[i], cum[i + 1], u - i); };
  const off = anchorX - f(anchorT);
  return { x: t => off + f(t), v: t => K(keys, t), d: t => f(t) };
}
const ST = makePath([[10.4, 0], [10.9, 222], [14.0, 222], [14.9, 0], [25.0, 0], [25.6, 200], [27.5, 200]], 10.4, 100);
const AL = makePath([[27.4, 0], [27.7, 180], [30.8, 150], [31.4, 0], [33.6, 0], [34.0, 160], [35.2, 90], [35.5, 0]], 35.5, 850);
const inStreet = t => t < 27.5;
const heroPath = t => (inStreet(t) ? ST : AL);
const knock = t => K([[36.35, 0], [36.9, -110, 'out']], t);
const heroX = t => heroPath(t).x(t) + (inStreet(t) ? 0 : knock(t));
const heroLift = t => K([[36.35, 0], [36.6, 70, 'out'], [37.0, 0, 'in']], t);

// ---------- datos ----------
const amp = (pre, t) => { for (const id in TL.voice) if (id[0] === pre) { const i = Math.floor((t - TL.voice[id]) * FPS); const e = VM[id].env; if (i >= 0 && i < e.length) return Math.min(1, e[i]); } return 0; };
const WHO = { n: ['NARRADOR', '#e8e8ff'], h: ['HENSEL', '#45f0dc'], m: ['MARA', '#ff7ac0'], s: ['SOMBRA', '#ff4a5e'] };
const shakeAt = t => { // impactos
  let s = 0; for (const [t0, a, d] of [[36.3, 28, .9], [6.0, 14, .6], [57.0, 36, 1.2], [42.5, 8, 1.0], [59.0, 10, .5]]) if (t >= t0 && t < t0 + d) s = Math.max(s, a * Math.pow(1 - (t - t0) / d, 2));
  return s;
};

// ---------- cámara ----------
function withCam(cam, fn) {
  const hh = 1.4 * Math.sin(cam.t * 1.3) + 1.1 * Math.sin(cam.t * 2.9), hv = 1.2 * Math.sin(cam.t * 1.7 + 1) + 1.0 * Math.sin(cam.t * 3.3); // pulso (cámara en mano)
  const sh = shakeAt(cam.t), r = rng(Math.floor(cam.t * 30) + 3);
  const sc = (SH / 900) * cam.z;
  cx.save(); cx.translate(SW / 2 + hh + (r() - .5) * sh, SH / 2 + hv + (r() - .5) * sh); cx.rotate((cam.rot || 0) + (r() - .5) * sh * .0012); cx.scale(sc, sc); cx.translate(-cam.x, -cam.y);
  fn(); cx.restore();
}
function drawHero(t, o = {}) {
  const x = heroX(t), lights = [{ x: 1010, y: 345, col: [255, 80, 30], r: 420, a: (o.wallA ?? 0) * .35 }, { x: 470, y: 220, col: [255, 60, 170], r: 380, a: .1 }, ...(o.lights || [])];
  if (inStreet(t)) lights.push({ x: x + 60, y: GROUND - 380, col: [255, 200, 130], r: 420, a: .12 }, { x: x - 160, y: GROUND - 200, col: [120, 150, 255], r: 420, a: .08 });
  const pa = poseAt(PK, t);
  return drawHensel(cx, {
    x, y: GROUND, dir: 1, scale: 1, t, poseFn: tt => { const q = poseAt(PK, tt); if (tt > 38.9 && tt < 41.9) { q.lean += .12 * Math.sin(tt * 5) * sm(38.9, 39.6, tt); q.head += .1 * Math.sin(tt * 4.3); } return q; }, distFn: tt => heroPath(tt).d(tt), walkFn: tt => clamp(heroPath(tt).v(tt) / 150), reachWorld: [985, 345],
    lights, amb: inStreet(t) ? [20, 30, 90, .13] : [40, 30, 90, .1], voice: amp('h', t), lift: heroLift(t), glowAura: pa.glow * .5,
  });
}
// ---------- escenas ----------
function coldOpen(t) {
  cx.fillStyle = '#0a0506'; cx.fillRect(0, 0, SW, SH);
  const beat = Math.max(0, Math.exp(-((t % 1.0) * 7)) + .6 * Math.exp(-(((t + .75) % 1.0) * 9))), zoom = 1 + t * .035 + beat * .02;
  cx.save(); cx.translate(SW / 2, SH / 2); cx.scale(zoom, zoom); cx.translate(-SW / 2, -SH / 2);
  const ey = 600, open = K([[0.7, 0], [2.4, 1, 'out']], t) * (1 - .0 * beat), eyeW = 330, eyeH = 210 * open;
  // piel con luz roja
  const sk = cx.createRadialGradient(SW / 2, ey, 40, SW / 2, ey, 700); sk.addColorStop(0, '#6e4a44'); sk.addColorStop(.5, '#3a2423'); sk.addColorStop(1, '#0d0708'); cx.fillStyle = sk; cx.fillRect(-50, -50, SW + 100, SH + 100);
  cx.strokeStyle = 'rgba(8,3,4,.7)'; cx.lineWidth = 6; cx.beginPath(); cx.moveTo(40, ey - 110); cx.quadraticCurveTo(SW / 2, ey - 360 * Math.max(.5, open), SW - 40, ey - 130); cx.stroke(); // pliegue del párpado
  cx.strokeStyle = HC.hair; cx.lineWidth = 26; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(60, ey - 250); cx.quadraticCurveTo(SW / 2 + 30, ey - 330 - open * 20, SW - 50, ey - 230); cx.stroke(); // ceja
  const lid = (up) => { cx.beginPath(); cx.moveTo(SW / 2 - eyeW, ey); cx.bezierCurveTo(SW / 2 - eyeW * .5, ey + (up ? -1 : .75) * eyeH * 1.3, SW / 2 + eyeW * .5, ey + (up ? -1 : .75) * eyeH * 1.3, SW / 2 + eyeW, ey); };
  cx.save(); lid(true); cx.bezierCurveTo(SW / 2 + eyeW * .5, ey + eyeH * 1, SW / 2 - eyeW * .5, ey + eyeH * 1, SW / 2 - eyeW, ey); cx.clip();
  cx.fillStyle = '#f1e3dc'; cx.fillRect(0, ey - 300, SW, 600);
  const ig = cx.createRadialGradient(SW / 2, ey, 10, SW / 2, ey, 170); ig.addColorStop(0, '#ffd27a'); ig.addColorStop(.35, '#ff8a2a'); ig.addColorStop(.75, '#b3280e'); ig.addColorStop(1, '#2a0804');
  cx.fillStyle = ig; cx.beginPath(); cx.arc(SW / 2, ey, 170, 0, TAU); cx.fill();
  cx.strokeStyle = 'rgba(255,220,150,.5)'; cx.lineWidth = 2; for (let i = 0; i < 70; i++) { const a = i / 70 * TAU; cx.beginPath(); cx.moveTo(SW / 2 + Math.cos(a) * 70, ey + Math.sin(a) * 70); cx.lineTo(SW / 2 + Math.cos(a) * 168, ey + Math.sin(a) * 168); cx.stroke(); }
  cx.fillStyle = '#080203'; hexPath(cx, SW / 2, ey, 62 + beat * 8, t * .5); cx.fill(); hexPath(cx, SW / 2, ey, 36, -t); cx.strokeStyle = 'rgba(255,120,60,.9)'; cx.lineWidth = 3; cx.stroke();
  cx.fillStyle = 'rgba(255,255,255,.9)'; cx.beginPath(); cx.ellipse(SW / 2 - 70, ey - 70, 34, 20, -.5, 0, TAU); cx.fill(); cx.beginPath(); cx.arc(SW / 2 + 80, ey + 70, 12, 0, TAU); cx.fill();
  const sd = cx.createLinearGradient(0, ey - eyeH, 0, ey); sd.addColorStop(0, 'rgba(0,0,0,.7)'); sd.addColorStop(.4, 'rgba(0,0,0,0)'); cx.fillStyle = sd; cx.fillRect(0, ey - 300, SW, 300);
  cx.restore();
  cx.strokeStyle = '#120708'; cx.lineWidth = 7; lid(true); cx.stroke();
  glow(cx, SW / 2, ey, 420, ORANGE, .5 * open * (1 + beat * .6));
  cx.restore();
  hexSigil(cx, SW / 2, ey, 420 + beat * 20, t * .2, ORANGE, .25 * open, t);
  particles(cx, { t0: 1, rate: 30, life: 3, seed: 5, size: [1, 3], pos: (i, b, r) => [r() * SW, SH + 20], vel: r => [(r() - .5) * 30, -60 - r() * 90], col: () => [255, 150, 70] }, t);
  cx.fillStyle = `rgba(255,255,255,${K([[5.1, 0], [5.6, 1, 'in'], [6.0, 1]], t)})`; cx.fillRect(0, 0, SW, SH);
}
function logoScene(t) {
  cx.fillStyle = '#050208'; cx.fillRect(0, 0, SW, SH);
  const u = t - 6.0, bg = cx.createRadialGradient(SW / 2, 560, 20, SW / 2, 560, 760); bg.addColorStop(0, '#1d0609'); bg.addColorStop(.5, '#0b0307'); bg.addColorStop(1, '#030106'); cx.fillStyle = bg; cx.fillRect(0, 0, SW, SH);
  // rayos volumétricos
  cx.save(); cx.globalCompositeOperation = 'lighter'; cx.translate(SW / 2, 560); for (let i = 0; i < 14; i++) { cx.save(); cx.rotate(i / 14 * TAU + t * .08); const g = cx.createLinearGradient(0, 0, 700, 0); g.addColorStop(0, 'rgba(255,90,40,.07)'); g.addColorStop(1, 'rgba(255,90,40,0)'); cx.fillStyle = g; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(700, -34); cx.lineTo(700, 34); cx.fill(); cx.restore(); } cx.restore();
  hexSigil(cx, SW / 2, 560, 380, t * .15, RED, .12, t); hexSigil(cx, SW / 2, 560, 300, -t * .2, ORANGE, .08, t);
  const sc = u < 0 ? 0 : 1.5 - .5 * EASE.back(clamp(u / .7)) + .02 * Math.sin(t * 1.5), al = clamp(u * 6), lw = 700, lh = lw * 756 / 1344;
  const shake = u > 0 && u < .5 ? (1 - u / .5) * 12 : 0;
  cx.save(); cx.translate(SW / 2 + (Math.random() - .5) * 0 + Math.sin(t * 90) * shake, 560 + Math.cos(t * 70) * shake); cx.scale(sc, sc); cx.globalAlpha = al;
  glow(cx, 0, 0, 420, [255, 90, 50], .12);
  cx.drawImage(LOGO, -lw / 2, -lh / 2, lw, lh);
  // destello de brillo sobre las letras
  const T = logoScene.tmp || (logoScene.tmp = document.createElement('canvas')); T.width = 700; T.height = 394; const tx = T.getContext('2d'); tx.clearRect(0, 0, 700, 394); tx.drawImage(LOGO, 0, 0, 700, 394);
  tx.globalCompositeOperation = 'source-atop'; const sx = lerp(-200, 900, clamp((u - .9) / 1.0)); const sg = tx.createLinearGradient(sx - 90, 0, sx + 90, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(.5, 'rgba(255,240,210,.95)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); tx.fillStyle = sg; tx.fillRect(0, 0, 700, 394);
  cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = al * (u > .9 && u < 2 ? 1 : 0); cx.drawImage(T, -lw / 2, -lh / 2, lw, lh); cx.restore();
  particles(cx, { t0: 6.0, rate: 70, life: 3, seed: 9, size: [1.5, 4], pos: (i, b, r) => [SW / 2 + (r() - .5) * 560, 560 + (r() - .5) * 200], vel: r => [(r() - .5) * 120, -50 - r() * 160], g: -10, col: () => [255, 150 + Math.random() * 0, 60] }, t);
  const ta = clamp((u - 1.7) / .6) * (1 - clamp((t - 10.1) / .4));
  cx.save(); cx.globalAlpha = ta; cx.textAlign = 'center'; cx.fillStyle = '#ffb27a'; cx.font = '900 30px Inter'; cx.letterSpacing = '12px'; cx.fillText('CAPÍTULO 1', SW / 2, 830); cx.fillStyle = '#fff'; cx.font = '900 62px Inter'; cx.letterSpacing = '6px'; cx.shadowColor = '#ff3a20'; cx.shadowBlur = 24; cx.fillText('EL DESPERTAR', SW / 2, 905); cx.restore();
  cx.fillStyle = `rgba(0,0,0,${1 - al})`; cx.fillRect(0, 0, SW, SH);
  cx.fillStyle = `rgba(255,255,255,${K([[6.0, .9], [6.35, 0, 'out']], t)})`; cx.fillRect(0, 0, SW, SH);
}
function streetScene(t) {
  const hx = heroX(t);
  const cam = {
    t, x: K([[10.4, hx + 135], [15.4, hx + 120], [16.0, hx + 30], [21.8, hx + 40], [22.6, hx + 120], [27.5, hx + 130]].map(a => [a[0], a[1]]), t),
    y: K([[10.4, 440], [15.4, 440], [16.4, 330], [21.8, 330], [22.8, 430]], t), z: K([[10.4, 1.0], [15.4, 1.12], [16.4, 1.75], [21.8, 1.85], [22.8, 1.1], [27.5, 1.25]], t), rot: K([[16, 0], [19, -.025], [22, 0]], t),
  };
  // la cámara sigue a Hensel (x relativa)
  cam.x = hx + K([[10.4, 135], [15.4, 120], [16.0, 40], [21.8, 55], [22.6, 120], [27.5, 135]], t);
  withCam(cam, () => {
    const bo = K([[10.5, 0], [17.5, 0], [19, .55], [23, .95], [27.5, 1]], t);
    sceneStreet(cx, { t, camX: cam.x, blackout: bo });
    drawHero(t);
    streetForeground(cx, cam.x, t);
  });
}
function alleyScene(t) {
  const hx = heroX(t);
  const camKeys = {
    x: [[27.5, 330], [35.0, 760], [35.6, 930], [36.3, 950], [36.5, 850], [37.5, 780], [38.8, 740], [41.0, 700], [42.2, 770], [48.0, 780], [48.7, 740], [49.0, 700], [51.6, 690], [52.2, 1040], [55.0, 1050], [55.4, 900], [57.4, 880], [58.5, 900]],
    y: [[27.5, 440], [35.0, 430], [35.6, 350], [36.5, 400], [38.8, 430], [41.0, 450], [42.2, 570], [48.0, 560], [48.7, 400], [49.0, 380], [51.6, 380], [52.2, 360], [55.0, 360], [55.4, 430], [58.5, 430]],
    z: [[27.5, 1.0], [35.0, 1.2], [35.6, 1.9], [36.3, 2.0], [36.5, 1.35], [38.8, 1.5], [41.0, 1.8], [42.2, .9], [48.0, .95], [48.7, 1.8], [49.0, 1.9], [51.6, 2.0], [52.2, 1.7], [55.0, 1.8], [55.4, 1.0], [57.4, 1.2], [58.5, 1.15]],
    rot: [[27.5, 0], [54, 0], [55.6, .04], [57.4, .02], [58.5, -.01]],
  };
  const cam = { t, x: K(camKeys.x, t), y: K(camKeys.y, t), z: K(camKeys.z, t), rot: K(camKeys.rot, t) };
  const g = K([[27.5, .25], [31, .5], [33.5, .8], [35.3, 1.1], [36.3, 3, 'out'], [37.0, 1.0], [39, .3], [42, .12], [58.5, .12]], t);
  const burstT = t - 36.3;
  withCam(cam, () => {
    sceneAlley(cx, { t, neon: 1 });
    wallLight(cx, 1010, 345, g * .9);
    wallHex(cx, { x: 1010, y: 345, t, g: clamp(g, 0, 1.6), crack: t > 36.3 ? 1 : .35 + .5 * sm(30, 36, t), charge: sm(35, 36.3, t) });
    // sombra del villano debajo
    const lunge = K([[55.6, 0], [56.1, .12, 'in'], [56.9, .12], [57.4, 0]], t) * 1, sx = 1130 + K([[55.6, 0], [56.1, -20, 'in'], [56.9, -20], [57.4, 0]], t) + K([[57.0, 0], [57.5, 120, 'out']], t) * (t > 57 ? 1 : 0), hit = K([[57.0, 1], [57.8, 0]], t) * (t > 57 ? 1 : 0);
    const hero = drawHero(t, { wallA: clamp(g * .7, 0, 1.4) * .6 + K([[42.6, 0], [43.6, .4]], t) * .0, lights: t > 42.5 ? [{ x: 1130, y: 420, col: [255, 40, 80], r: 420, a: .1 * sm(42.5, 44, t) }] : [] });
    drawSombra(cx, { x: sx, y: GROUND, scale: 1, t, appear: K([[42.5, 0], [44.2, 1, 'out']], t), talk: Math.max(amp('s', t), 0), lunge, hit, dir: -1 });
    const hand = hero.world(hero.sk.arms.n.wr);
    // el estallido lo toca; la luz de la pared fluye a su pecho mientras está inconsciente: de ahí nace su poder
    if (t > 36.3 && t < 38.2) for (let i = 0; i < 4; i++) { const u = clamp((t - 36.3) / .9); bolt(cx, 1010, 345, lerp(1010, hand[0], u), lerp(345, hand[1], u), Math.floor(t * 20) * 7 + i, ORANGE, 2.6, 36); }
    if (t > 41.9 && t < 48.9) {
      const ch = hero.world(hero.sk.sh), fa = sm(41.9, 43.6, t) * (1 - sm(47.6, 48.9, t));
      if (t < 47.0) for (let i = 0; i < 3; i++) bolt(cx, 1010, 345, ch[0] + 10, ch[1], Math.floor(t * 18) * 5 + i, ORANGE, 2.2 + fa * 1.2, 40);
      glow(cx, ch[0], ch[1], 120 + 200 * fa, ORANGE, .7 * fa); hexSigil(cx, ch[0], ch[1] - 6, 46 + 54 * fa, t * 1.2, [255, 160, 70], .9 * fa, t); hexSigil(cx, ch[0], ch[1] - 6, 86 + 70 * fa, -t * .8, ORANGE, .5 * fa, t);
      particles(cx, { t0: 41.9, t1: 48.5, rate: 60, life: 1.8, seed: 55, size: [1.2, 3.4], pos: (i, b, r) => [ch[0] + (r() - .5) * 150, ch[1] + (r() - .5) * 40], vel: r => [(r() - .5) * 40, -50 - r() * 120], col: () => [255, 170, 80] }, t);
      if (t > 46.4 && t < 47.4) ring(cx, ch[0], ch[1], (t - 46.4) * 700, 8, [255, 220, 170], clamp(1 - (t - 46.4) * 1.3));
    }
    // poder en la mano
    const pw = K([[47.8, 0], [48.7, 1, 'back']], t) * (t < 58.4 ? 1 : 0) * (t > 47.5 ? 1 : 0);
    if (pw > 0.01) {
      const hr = 40 * pw + (t > 55.4 ? 14 : 0);
      glow(cx, hand[0] + 24, hand[1], 130 * pw, ORANGE, .8);
      hexSigil(cx, hand[0] + 30, hand[1], hr * 1.5, t * 1.4, [255, 150, 60], .95 * pw, t); hexSigil(cx, hand[0] + 30, hand[1], hr * 2.4, -t * .9, ORANGE, .5 * pw, t);
      for (let i = 0; i < 6; i++) { const a = t * 2.2 + i / 6 * TAU, rr = 80 * pw; hexPath(cx, hand[0] + 30 + Math.cos(a) * rr, hand[1] + Math.sin(a) * rr * .8, 7, a * 2); cx.save(); cx.globalCompositeOperation = 'lighter'; cx.fillStyle = 'rgba(255,170,80,.9)'; cx.fill(); cx.restore(); }
      particles(cx, { t0: 47.8, t1: 58.4, rate: 50, life: 1.3, seed: 21, size: [1.2, 3.2], pos: (i, b, r) => [hand[0] + 30 + (r() - .5) * 60, hand[1] + (r() - .5) * 60], vel: r => [(r() - .5) * 90, -30 - r() * 110], col: () => [255, 170, 80] }, t);
    }
    // escudo hexagonal
    const R = K([[55.8, 0], [56.35, 135, 'back']], t) * (t > 55.8 ? 1 : 0);
    if (R > 1 && t < 58.4) honeycomb(cx, hand[0] + 40, hand[1] + 14, R, [255, 130, 60], clamp((t - 55.8) * 4) * (1 - sm(57.9, 58.4, t)), t, 1000, 420, 57.0);
    // impacto
    if (t > 57) { const u = t - 57; for (let k = 0; k < 3; k++) ring(cx, 1000, 420, u * (900 - k * 200), 8 - k * 2, k ? RED : [255, 220, 160], clamp(1 - u * 1.6)); glow(cx, 1000, 420, 360 * (1 - u * .5), [255, 200, 140], clamp(1 - u * 1.5));
      particles(cx, { t0: 57, t1: 57.3, rate: 220, life: 1.1, seed: 4, size: [1.4, 3.4], shape: 'streak', pos: () => [1000, 420], vel: r => { const a = r() * TAU, s = 200 + r() * 700; return [Math.cos(a) * s, Math.sin(a) * s]; }, col: () => [255, 190, 110] }, t); }
    // estallido inicial
    if (burstT > 0 && burstT < 1.4) { for (let k = 0; k < 3; k++) ring(cx, 1010, 345, burstT * (1500 - k * 350), 12 - k * 3, k ? ORANGE : [255, 235, 200], clamp(1 - burstT * 1.2)); glow(cx, 1010, 345, 600, [255, 160, 70], clamp(1 - burstT * 1.1));
      particles(cx, { t0: 36.3, t1: 36.6, rate: 260, life: 1.4, seed: 8, size: [1.5, 3.6], shape: 'streak', pos: () => [1010, 345], vel: r => { const a = Math.PI * (.55 + r() * .9), s = 150 + r() * 900; return [Math.cos(a) * s, Math.sin(a) * s]; }, col: () => [255, 160, 70] }, t); }
    // polvo/ascuas flotando
    particles(cx, { t0: 27.5, rate: 14, life: 5, seed: 66, size: [.8, 2.2], alpha: .7, pos: (i, b, r) => [r() * 1300, GROUND + 30 - r() * 140], vel: r => [(r() - .5) * 14, -8 - r() * 16], col: () => [255, 170, 120] }, t);
  });
}
function hexWipe(p) { // p 0..1..0 ; cubre con hexágonos negros
  if (p <= 0) return; const s = 64, h = s * Math.sqrt(3) / 2 * 2;
  cx.save(); cx.fillStyle = '#05020a';
  for (let r = -1; r < SH / h + 2; r++) for (let c = -1; c < SW / (s * 1.5) + 2; c++) { const x = c * s * 1.5, y = r * h + (c & 1 ? h / 2 : 0), d = Math.hypot(x - SW / 2, y - SH / 2) / 800, rr = s * 1.1 * clamp(p * 2.4 - d * 1.3); if (rr > .5) { hexPath(cx, x, y, rr, 0); cx.fill(); } }
  cx.restore();
}
function endCard(t) {
  const u = t - 58.9;
  const bg = cx.createLinearGradient(0, 0, 0, SH); bg.addColorStop(0, '#190508'); bg.addColorStop(.6, '#0a0308'); bg.addColorStop(1, '#040208'); cx.fillStyle = bg; cx.fillRect(0, 0, SW, SH);
  cx.save(); cx.globalAlpha = .55; honeycomb(cx, SW / 2, 640, 920, [255, 60, 40], .45, t); cx.restore();
  hexSigil(cx, SW / 2, 600, 430, t * .12, RED, .22, t);
  // título
  const pop = EASE.back(clamp(u / .5)), ty = 250;
  cx.save(); cx.translate(SW / 2, ty); cx.scale(.7 + .3 * pop, .7 + .3 * pop); cx.globalAlpha = clamp(u * 4); cx.textAlign = 'center'; cx.font = '900 96px Inter'; cx.lineJoin = 'round';
  const tg = cx.createLinearGradient(0, -90, 0, 130); tg.addColorStop(0, '#fff'); tg.addColorStop(.5, '#ffd9b0'); tg.addColorStop(1, '#ff7a3a'); cx.shadowColor = '#ff3a20'; cx.shadowBlur = 36; cx.strokeStyle = '#2a0508'; cx.lineWidth = 16; cx.strokeText('¿QUÉ HARÁ', 0, 0); cx.strokeText('HENSEL?', 0, 104); cx.fillStyle = tg; cx.fillText('¿QUÉ HARÁ', 0, 0); cx.fillText('HENSEL?', 0, 104); cx.restore();
  // Hensel en poder
  const hp = Object.assign({}, POSE0, POSES.power, { lean: .06, glow: 1 }); const A = { x: 250, y: 786, t };
  glow(cx, 330, 600, 300, ORANGE, .5);
  const hero = drawHensel(cx, { x: A.x, y: A.y, dir: 1, scale: 1.12, t, poseFn: () => hp, distFn: () => 0, walkFn: () => 0, reachWorld: [0, 0], lights: [{ x: 420, y: 560, col: [255, 110, 40], r: 400, a: .55 }], amb: [60, 20, 40, .18], voice: 0, glowAura: .8 });
  const hand = hero.world(hero.sk.arms.n.wr); hexSigil(cx, hand[0] + 34, hand[1], 64, t * 1.4, [255, 160, 70], .95, t); hexSigil(cx, hand[0] + 34, hand[1], 108, -t, ORANGE, .5, t);
  particles(cx, { t0: 58.9, rate: 40, life: 1.6, seed: 31, size: [1.2, 3.2], pos: (i, b, r) => [hand[0] + 34 + (r() - .5) * 90, hand[1] + (r() - .5) * 90], vel: r => [(r() - .5) * 80, -30 - r() * 100], col: () => [255, 170, 80] }, t);
  // tarjetas de opciones
  const CARDS = [['1', 'PELEAR', 'Enfrentar a la Sombra', 65.4, 68.7], ['2', 'HUIR', 'Buscar a Mara', 68.8, 71.6], ['3', 'PREGUNTAR', '¿Qué quiere la Sombra?', 71.7, 75.4]];
  CARDS.forEach((c, i) => {
    const t0 = TL.cards[i], a = EASE.back(clamp((t - t0) / .55)); if (a <= 0) return;
    const act = t >= c[3] && t < c[4] ? 1 : 0, fin = t > 75.5 ? .5 + .5 * Math.sin(t * 5 + i * 2) : 0, hl = Math.max(act, fin * .6);
    const x = lerp(SW + 40, 40, a), y = 868 + i * 128, w = 640, h = 108;
    cx.save(); cx.globalAlpha = clamp((t - t0) * 5);
    const gg = cx.createLinearGradient(x, y, x + w, y); gg.addColorStop(0, `rgba(${40 + hl * 70},10,18,.92)`); gg.addColorStop(1, 'rgba(14,6,16,.92)'); cx.fillStyle = gg; cx.strokeStyle = `rgba(255,${90 + hl * 100},60,${.55 + hl * .45})`; cx.lineWidth = 3 + hl * 2; cx.shadowColor = '#ff4a20'; cx.shadowBlur = 10 + hl * 28; cx.beginPath(); cx.roundRect(x, y, w, h, 22); cx.fill(); cx.stroke(); cx.shadowBlur = 0;
    hexPath(cx, x + 62, y + h / 2, 42, Math.PI / 6); cx.fillStyle = `rgba(255,${100 + hl * 60},50,.95)`; cx.fill(); cx.fillStyle = '#2a0608'; cx.font = '900 52px Inter'; cx.textAlign = 'center'; cx.fillText(c[0], x + 62, y + h / 2 + 19);
    cx.textAlign = 'left'; cx.fillStyle = '#fff'; cx.font = '900 44px Inter'; cx.fillText(c[1], x + 128, y + 52); cx.fillStyle = '#ffb899'; cx.font = '700 27px Inter'; cx.fillText(c[2], x + 130, y + 88);
    cx.restore();
  });
  const ca = clamp((t - 75.5) / .5), bar = clamp((t - 75.5) / 6.0);
  cx.save(); cx.globalAlpha = ca; cx.textAlign = 'center'; cx.fillStyle = '#fff'; cx.font = '900 34px Inter'; cx.shadowColor = '#000'; cx.shadowBlur = 10; cx.fillText('COMENTA 1, 2 o 3', SW / 2, 1262 - 8); cx.restore();
  cx.fillStyle = 'rgba(255,255,255,.15)'; cx.fillRect(40, 1268, 640, 6); cx.fillStyle = '#ff5a2a'; cx.fillRect(40, 1268, 640 * bar * ca, 6);
  cx.fillStyle = `rgba(255,255,255,${K([[58.9, .0], [58.95, .55], [59.5, 0, 'out']], t)})`; cx.fillRect(0, 0, SW, SH);
}
// ---------- subtítulos y marca ----------
function captions(t) {
  for (const l of MAN.lines) {
    const st = TL.voice[l.id], d = VM[l.id].dur; if (t < st || t > st + d + .15 || t > 58.5) continue;
    const words = l.t.split(' '), prog = clamp((t - st) / d), idx = Math.min(words.length - 1, Math.floor(prog * words.length)); const [nm, col] = WHO[l.id[0]];
    cx.save(); cx.font = '900 46px Inter'; cx.textAlign = 'center'; cx.lineJoin = 'round';
    const lines = [], maxW = 620; let cur = [];
    words.forEach((w, i) => { const test = [...cur, [w, i]].map(a => a[0]).join(' '); if (cx.measureText(test).width > maxW && cur.length) { lines.push(cur); cur = [[w, i]]; } else cur.push([w, i]); }); lines.push(cur);
    const y0 = 1010 - (lines.length - 1) * 30, fa = clamp((t - st) * 10) * clamp((st + d + .15 - t) * 10);
    cx.globalAlpha = fa; cx.fillStyle = col; cx.font = '900 24px Inter'; cx.letterSpacing = '5px'; cx.shadowColor = '#000'; cx.shadowBlur = 8; cx.fillText(nm, SW / 2, y0 - 52); cx.letterSpacing = '0px'; cx.font = '900 46px Inter';
    lines.forEach((ln, li) => {
      const full = ln.map(a => a[0]).join(' '), wTot = cx.measureText(full).width; let x = SW / 2 - wTot / 2; const y = y0 + li * 60;
      cx.textAlign = 'left';
      ln.forEach(([w, i]) => { const ww = cx.measureText(w + ' ').width; cx.strokeStyle = '#000'; cx.lineWidth = 11; cx.strokeText(w, x, y); cx.fillStyle = i === idx ? '#ffd84a' : '#fff'; cx.fillText(w, x, y); x += ww; });
    });
    cx.restore();
  }
}
function badge(t) {
  if (t < 10.8 || t > 58.4) return; const a = clamp((t - 10.8) / .6);
  cx.save(); cx.globalAlpha = .92 * a; const w = 190, h = w * 756 / 1344; cx.drawImage(LOGO, SW / 2 - w / 2, 70, w, h);
  cx.font = '900 20px Inter'; cx.textAlign = 'center'; cx.letterSpacing = '6px'; cx.fillStyle = '#fff'; cx.shadowColor = '#000'; cx.shadowBlur = 8; cx.fillText('PARTE 1', SW / 2, 70 + h + 28); cx.restore();
}
function renderFrame(fr) {
  const t = fr / FPS;
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over'; cx.fillStyle = '#000'; cx.fillRect(0, 0, SW, SH);
  let pp = { frame: fr, bloom: .36, streak: .4, tint: [255, 140, 90], tintA: .12 };
  if (t < 6) coldOpen(t); else if (t < 10.5) logoScene(t); else if (t < 27.5) { streetScene(t); pp.tint = [60, 100, 255]; pp.tintA = .18; } else if (t < 58.5) { alleyScene(t); pp.tint = [140, 80, 200]; pp.tintA = .14; } else { endCard(t); }
  // destellos blancos y viraje
  const fl = K([[36.28, 0], [36.34, 1, 'out'], [36.9, 0]], t) * .85 + (t > 56.98 ? K([[57.0, 1], [57.7, 0, 'out']], t) * .9 : 0);
  if (fl > .01) { cx.fillStyle = `rgba(255,${235 - fl * 20 | 0},${200},${fl})`; cx.fillRect(0, 0, SW, SH); }
  pp.aberr = Math.max(0, shakeAt(t) * .25) + (t > 36.3 && t < 36.9 ? 4 : 0);
  postprocess(cx, pp);
  const wp = Math.max(K([[27.0, 0], [27.5, 1, 'in'], [27.95, 0, 'out']], t), K([[58.0, 0], [58.5, 1, 'in'], [59.0, 0, 'out']], t), K([[10.1, 0], [10.5, 1, 'in'], [10.9, 0, 'out']], t) * .0);
  hexWipe(wp);
  // fundidos a negro al inicio/fin
  cx.fillStyle = `rgba(0,0,0,${K([[0, 1], [.5, 0]], t) + K([[81.4, 0], [82, 1]], t)})`; cx.fillRect(0, 0, SW, SH);
  badge(t); captions(t);
}
(async () => {
  cv = document.getElementById('c'); cx = cv.getContext('2d');
  const j = u => fetch(u).then(r => r.json());
  TL = await j('/episodes/ep01/timeline.json'); VM = await j('/build/audio/ep01/voice_meta.json'); MAN = await j('/episodes/ep01/audio_manifest.json');
  LOGO = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = '/assets/logo.png'; });
  await document.fonts.load('900 40px Inter'); await document.fonts.load('700 40px Inter');
  ppInit(SW, SH); window.READY = true;
})();

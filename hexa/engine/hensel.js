// Hensel — personaje con esqueleto: huesos, cinemática inversa (piernas y alcance de brazo),
// ciclo de caminata anclado a la distancia recorrida (los pies no resbalan), parpadeo,
// respiración, seguimiento de mirada, lipsync por volumen de voz y cabello con inercia.
const HC = {
  skin: '#e6bfa4', skinSh: '#c58f74', skinDk: '#9a6650',
  hair: '#1c120e', hair2: '#33211a', hairHi: '#6b4733',
  hood: '#1f3358', hoodLt: '#34558c', hoodDk: '#0f1a30', accent: '#38e0cf',
  jeans: '#2d4270', jeansDk: '#18233f', shoe: '#f3f3f6', shoeDk: '#b9bccb', sole: '#d6322e',
  pack: '#657a3f', packDk: '#3d4a26', ink: 'rgba(10,6,20,.75)',
  hasPack: true, hasHood: true, hairStyle: 'wavy', beard: 0, headScale: 1, capCol: '#c62d2d',
};
const DIM = { thigh: 70, shin: 68, ankle: 12, torso: 96, upper: 56, fore: 52, hipH: 142 };

// ---------- biblioteca de poses (ángulos en radianes; 0 = brazo abajo, + = hacia delante) ----------
const POSE0 = {
  lean: .04, head: .0, drop: 0, armLock: 0,
  nSh: .08, nEl: .18, fSh: -.05, fEl: .15, // brazo cercano / lejano
  fxN: 8, fxF: -12, // separación de pies en reposo
  brow: 0, sad: 0, smile: .15, eyeW: 0, lookX: .3, lookY: 0, mouth: -1, glow: 0, open: 0, // open: mano abierta
  phone: 0, lift: 0, lie: 0, shut: 0, tear: 0, cry: 0,
  reach: 0, // 0..1 peso del IK de alcance (objetivo en reachX/reachY, mundo)
  hurt: 0,
};
const POSES = {
  idle: {},
  walk: { lean: .07 },
  phone: { phone: 1, armLock: 1, nSh: 1.15, nEl: 2.1, fSh: .05, fEl: .12, head: -.05, lean: .02, brow: .2, sad: .3 },
  phoneDown: { phone: 1, armLock: .6, nSh: .5, nEl: 1.1, smile: .3 },
  look: { lean: .06, head: .08, brow: .4, eyeW: .3, lookX: .9, lookY: -.15, smile: -.1, nSh: .1, nEl: .3 },
  curious: { lean: .16, head: .14, brow: .6, eyeW: .4, lookX: .95, lookY: -.1, smile: -.15, nSh: .2, nEl: .5, fSh: -.1, fEl: .3 },
  reach: { lean: .26, head: .12, brow: .3, eyeW: .5, lookX: 1, lookY: -.1, reach: 1, armLock: 1, fSh: -.3, fEl: .4, smile: -.2, drop: 6, fxN: 24, fxF: -20 },
  hurt: { lean: -.34, head: -.28, brow: .9, sad: .9, eyeW: 1, nSh: -.7, nEl: .6, fSh: -.9, fEl: .5, smile: -.8, mouth: .9, lookX: .6, lookY: -.3, armLock: 1, drop: 12, fxN: -6, fxF: -34, hurt: 1 },
  scared: { lean: -.18, head: -.1, brow: 1, sad: .7, eyeW: 1, nSh: .9, nEl: 1.5, fSh: .7, fEl: 1.7, smile: -.6, mouth: .35, lookX: .8, lookY: -.1, armLock: 1, drop: 10, fxN: 20, fxF: -26 },
  power: { lean: .02, head: -.04, brow: .5, eyeW: .6, nSh: 1.45, nEl: .15, fSh: .15, fEl: .35, smile: -.3, lookX: .9, lookY: -.05, glow: 1, open: 1, armLock: 1, fxN: 14, fxF: -18, drop: 4 },
  shield: { lean: .14, head: .02, brow: -.9, eyeW: .3, nSh: 1.4, nEl: .12, fSh: 1.2, fEl: .2, smile: -.8, mouth: .75, lookX: 1, glow: 1, open: 1, armLock: 1, fxN: 34, fxF: -30, drop: 14 },
  dizzy: { lean: -.08, head: .28, brow: .6, sad: .9, eyeW: -.3, shut: .45, nSh: 1.6, nEl: 2.3, fSh: .5, fEl: .7, smile: -.7, lookY: .4, armLock: 1, drop: 9, fxN: 18, fxF: -22, glow: .2 },
  faint: { lie: 1, shut: 1, armLock: 1, lean: 0, head: -.05, nSh: .3, nEl: .15, fSh: -.35, fEl: .2, smile: -.1, drop: 0, fxN: 6, fxF: -6, glow: .1 },
  wake: { lie: .42, shut: 0, glow: 1, armLock: 1, lean: .1, head: .05, brow: .5, eyeW: .8, nSh: 1.0, nEl: .5, fSh: .4, fEl: .6, smile: -.4, lookX: .9, drop: 14, fxN: 30, fxF: -26 },
  sitBed: { lean: .1, head: .22, brow: .2, sad: .7, nSh: .35, nEl: .55, fSh: .2, fEl: .6, smile: -.4, lookY: .4, drop: 62, fxN: 68, fxF: 58, armLock: 1 },
  hugDog: { lean: .16, head: .3, brow: .1, sad: .6, nSh: .85, nEl: .9, fSh: .75, fEl: .95, smile: .2, lookY: .5, drop: 62, fxN: 68, fxF: 58, armLock: 1 },
  playSit: { lean: .12, head: .12, brow: .3, sad: .1, nSh: .9, nEl: .5, fSh: .7, fEl: .6, smile: .9, lookY: .3, drop: 62, fxN: 68, fxF: 58, armLock: 1 },
  sadStand: { lean: .1, head: .26, brow: .3, sad: .8, smile: -.6, lookX: .1, lookY: .6, nSh: .1, nEl: .3, fSh: -.05, fEl: .2 },
  sadWalk: { lean: .12, head: .26, brow: .3, sad: .8, smile: -.6, lookX: .2, lookY: .6 },
  cryHands: { lean: .12, head: .25, brow: .8, sad: 1, shut: .85, nSh: 1.2, nEl: 2.3, fSh: 1.1, fEl: 2.4, smile: -.8, mouth: .5, tear: 1, cry: 1, armLock: 1, drop: 8, fxN: 14, fxF: -16 },
  sob: { lean: .16, head: .34, brow: .9, sad: 1, shut: .6, nSh: .5, nEl: .6, fSh: .3, fEl: .5, smile: -.9, mouth: .35, tear: 1, cry: 1, armLock: 1, drop: 6, fxN: 12, fxF: -14 },
  plead: { lean: .14, head: .06, brow: .9, sad: 1, eyeW: .5, nSh: 1.3, nEl: .5, fSh: 1.15, fEl: .6, smile: -.8, tear: .9, cry: 1, lookX: .8, armLock: 1, drop: 6, fxN: 16, fxF: -18 },
  hitCheek: { lean: -.18, head: -.38, brow: 1, sad: 1, shut: .85, nSh: 1.25, nEl: 2.3, fSh: .6, fEl: .8, smile: -.8, mouth: .2, tear: 1, cry: 1, armLock: 1, drop: 8, fxN: -4, fxF: -30 },
  yell: { lean: .16, head: .12, brow: -1, nSh: 1.0, nEl: .4, fSh: .8, fEl: .7, smile: -.6, armLock: 1, drop: 4, fxN: 20, fxF: -18, lookX: .9 },
  yellPoint: { lean: .2, head: .1, brow: -1, nSh: 1.55, nEl: .05, fSh: .3, fEl: .7, smile: -.6, armLock: 1, drop: 6, fxN: 24, fxF: -20, lookX: 1 },
  swing: { lean: .34, head: .1, brow: -1, nSh: 1.9, nEl: .1, fSh: .5, fEl: .6, smile: -.6, armLock: 1, drop: 8, fxN: 30, fxF: -20, lookX: 1 },
  backSwing: { lean: -.2, head: .0, brow: -1, nSh: -.9, nEl: .5, fSh: .4, fEl: .7, smile: -.6, armLock: 1, drop: 6, fxN: 16, fxF: -22, lookX: .9 },
  shamed: { lean: .2, head: .4, brow: .6, sad: 1, nSh: .2, nEl: .6, fSh: .15, fEl: .5, smile: -.7, mouth: -1, lookY: .7, armLock: 1, fxN: 8, fxF: -10, tear: .5 },
  gasp: { lean: -.1, head: -.1, brow: 1, eyeW: 1, nSh: 1.2, nEl: 2.2, fSh: .6, fEl: 1.0, smile: -.5, mouth: .6, armLock: 1, lookX: .8 },
  laugh: { lean: -.14, head: -.32, brow: .4, shut: .65, nSh: .6, nEl: 1.1, fSh: .5, fEl: .8, smile: 1, mouth: .9, armLock: 1, drop: 6, fxN: 16, fxF: -16 },
  mock: { lean: .12, head: .08, brow: .5, nSh: 1.45, nEl: .15, fSh: .15, fEl: .4, smile: .9, mouth: -1, armLock: 1, lookX: 1, fxN: 20, fxF: -16 },
  startled: { lean: -.12, head: -.12, brow: 1, eyeW: 1, nSh: .5, nEl: .6, fSh: .4, fEl: .6, smile: -.2, mouth: .3, lookX: 1, lookY: -.3, armLock: 1, drop: 4, fxN: 12, fxF: -20 },
  awe: { lean: -.04, head: -.12, brow: .9, eyeW: 1, nSh: .1, nEl: .3, fSh: .05, fEl: .2, smile: 0, mouth: .25, lookX: .8, lookY: -.55, tear: .5 },
  shock: { lean: -.1, head: -.06, brow: 1, eyeW: 1, nSh: .5, nEl: .9, fSh: .35, fEl: .8, smile: -.4, mouth: .5, lookX: .9, lookY: -.05, glow: .5, armLock: 1, drop: 6, fxN: 14, fxF: -20 },
};
function poseAt(keys, t) { // keys: [[t, 'nombre'|{...}, ease?, {overrides}?], ...]
  const get = k => Object.assign({}, POSE0, typeof k === 'string' ? POSES[k] : k);
  if (t <= keys[0][0]) return get(keys[0][1]);
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) {
    const a = get(keys[i - 1][1]), b = get(keys[i][1]), u = EASE[keys[i][2] || 'io']((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])), o = {};
    for (const k in a) o[k] = lerp(a[k], b[k], u);
    return o;
  }
  return get(keys[keys.length - 1][1]);
}

// ---------- cinemática ----------
function ik2(hx, hy, ax, ay, L1, L2, bend) { // devuelve rodilla/codo
  let dx = ax - hx, dy = ay - hy, d = Math.hypot(dx, dy);
  d = clamp(d, Math.abs(L1 - L2) + .01, L1 + L2 - .01);
  const base = Math.atan2(dy, dx), c = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), th = base + bend * Math.acos(c);
  return { kx: hx + Math.cos(th) * L1, ky: hy + Math.sin(th) * L1, ax: hx + Math.cos(base) * d, ay: hy + Math.sin(base) * d };
}

// Calcula el esqueleto completo en coordenadas locales (mirando a +x, suelo y=0)
function solveHensel(S, t) {
  // S: {pose, dist, walk(0..1), speed, reachX, reachY (locales), t}
  const p = S.pose, sk = {}, w = S.walk;
  const ph = S.dist * .6 / 120; // ciclo = distancia * duty / zancada
  const breathe = Math.sin(t * 2.2) * (1 - w * .6);
  const bob = 4.5 * Math.cos(4 * Math.PI * ph) * w;
  const hipY = -DIM.hipH + p.drop * 1 + bob + breathe * .6;
  const hipX = 0;
  sk.hip = [hipX, hipY];
  // pies
  const footWalk = (u, near) => {
    const duty = .6, S2 = 60; u = ((u % 1) + 1) % 1;
    if (u < duty) return [lerp(S2, -S2, u / duty), 0, 0, true];
    const q = (u - duty) / (1 - duty); return [lerp(-S2, S2, EASE.io(q)), -26 * Math.sin(Math.PI * q) ** 1.2, lerp(.45, -.35, q), false];
  };
  const idleN = [p.fxN, 0, 0], idleF = [p.fxF, 0, 0];
  const wN = footWalk(ph, true), wF = footWalk(ph + .5, false);
  const fN = [lerp(idleN[0], wN[0], w), lerp(0, wN[1], w), lerp(0, wN[2], w)], fF = [lerp(idleF[0], wF[0], w), lerp(0, wF[1], w), lerp(0, wF[2], w)];
  const legs = {};
  for (const [name, f] of [['n', fN], ['f', fF]]) {
    const ax = hipX + f[0], ay = f[1] - DIM.ankle;
    const r = ik2(hipX, hipY, ax, ay, DIM.thigh, DIM.shin, -1);
    legs[name] = { knee: [r.kx, r.ky], ankle: [r.ax, r.ay], ang: f[2] };
  }
  sk.legs = legs;
  // torso
  const lean = p.lean + w * .05 + breathe * .004, la = lean;
  sk.lean = lean;
  sk.sh = [hipX + Math.sin(la) * DIM.torso, hipY - Math.cos(la) * DIM.torso + breathe * .8];
  const hA = p.head + lean * .6 + .02 * Math.sin(t * 1.3) + w * .02 * Math.sin(4 * Math.PI * ph);
  sk.neck = [sk.sh[0] + Math.sin(lean * .8) * 16, sk.sh[1] - Math.cos(lean * .8) * 16];
  sk.headA = hA;
  sk.head = [sk.neck[0] + Math.sin(hA) * 38, sk.neck[1] - Math.cos(hA) * 38];
  // brazos: FK con balanceo de caminata mezclado según armLock
  const sw = Math.sin(2 * Math.PI * ph), aw = w * (1 - p.armLock);
  const idleSway = Math.sin(t * 1.7) * .03;
  const arms = {};
  for (const [name, a0, b0, sgn, anchor] of [['n', p.nSh, p.nEl, -1, [3, 5]], ['f', p.fSh, p.fEl, 1, [-5, 4]]]) {
    let a = lerp(a0 + idleSway, sgn * .62 * sw, aw), b = lerp(b0, .35 + .25 * Math.max(0, sgn * -sw), aw);
    const sx = sk.sh[0] + anchor[0], sy = sk.sh[1] + anchor[1];
    let el = [sx + Math.sin(a) * DIM.upper, sy + Math.cos(a) * DIM.upper], wr = [el[0] + Math.sin(a + b) * DIM.fore, el[1] + Math.cos(a + b) * DIM.fore];
    if (name === 'n' && p.reach > .01) { // IK hacia el objetivo
      const r = ik2(sx, sy, S.reachX, S.reachY, DIM.upper, DIM.fore, 1);
      el = [lerp(el[0], r.kx, p.reach), lerp(el[1], r.ky, p.reach)]; wr = [lerp(wr[0], r.ax, p.reach), lerp(wr[1], r.ay, p.reach)];
    }
    arms[name] = { sh: [sx, sy], el, wr };
  }
  sk.arms = arms;
  return sk;
}

// ---------- dibujo ----------
function limb(ctx, a, b, wa, wb, c1, c2, c3, ink = true) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx);
  ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(ang);
  const g = ctx.createLinearGradient(0, -Math.max(wa, wb) / 2, 0, Math.max(wa, wb) / 2);
  g.addColorStop(0, c1); g.addColorStop(.45, c2); g.addColorStop(1, c3);
  ctx.fillStyle = g; ctx.beginPath();
  ctx.moveTo(0, -wa / 2); ctx.lineTo(L, -wb / 2); ctx.arc(L, 0, wb / 2, -Math.PI / 2, Math.PI / 2); ctx.lineTo(0, wa / 2); ctx.arc(0, 0, wa / 2, Math.PI / 2, -Math.PI / 2); ctx.closePath();
  ctx.fill(); if (ink) { ctx.strokeStyle = HC.ink; ctx.lineWidth = 2.2; ctx.stroke(); }
  ctx.restore();
}
function drawShoe(ctx, ankle, ang, dark) {
  ctx.save(); ctx.translate(ankle[0], ankle[1] + 4); ctx.rotate(ang * .7);
  const c = dark ? HC.shoeDk : HC.shoe;
  ctx.fillStyle = c; ctx.strokeStyle = HC.ink; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-11, -9); ctx.lineTo(7, -10); ctx.quadraticCurveTo(14, -6, 28, 2); ctx.quadraticCurveTo(33, 7, 28, 10); ctx.lineTo(-13, 10); ctx.quadraticCurveTo(-17, 2, -11, -9); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = dark ? '#8c2523' : HC.sole; ctx.beginPath(); ctx.moveTo(-14, 6); ctx.lineTo(29, 6); ctx.quadraticCurveTo(34, 8, 28, 11); ctx.lineTo(-13, 11); ctx.closePath(); ctx.fill();
  ctx.fillStyle = dark ? '#2a8f86' : HC.accent; ctx.beginPath(); ctx.moveTo(-2, -4); ctx.lineTo(10, -3); ctx.lineTo(4, 3); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawHand(ctx, wr, el, open, glow, t) {
  const ang = Math.atan2(wr[1] - el[1], wr[0] - el[0]);
  ctx.save(); ctx.translate(wr[0], wr[1]); ctx.rotate(ang);
  ctx.fillStyle = HC.skin; ctx.strokeStyle = HC.ink; ctx.lineWidth = 2;
  if (open > .3) { // mano abierta, dedos en abanico
    ctx.beginPath(); ctx.ellipse(6, 0, 11, 10, 0, 0, TAU); ctx.fill(); ctx.stroke();
    for (let i = -2; i <= 2; i++) { ctx.save(); ctx.rotate(i * .26); ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(25 - Math.abs(i) * 2, 0); ctx.lineWidth = 6.5; ctx.lineCap = 'round'; ctx.strokeStyle = HC.ink; ctx.stroke(); ctx.lineWidth = 4.2; ctx.strokeStyle = HC.skin; ctx.stroke(); ctx.restore(); }
  } else { ctx.beginPath(); ctx.ellipse(7, 1, 10.5, 9, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(4, -3); ctx.quadraticCurveTo(12, -8, 16, -2); ctx.strokeStyle = HC.skinSh; ctx.lineWidth = 3; ctx.stroke(); }
  ctx.restore();
}
function drawPhone(ctx, wr, el, p, t) {
  const ang = Math.atan2(wr[1] - el[1], wr[0] - el[0]);
  ctx.save(); ctx.translate(wr[0], wr[1]); ctx.rotate(ang - .5 + (p.phone > .5 ? 0 : 0)); const bz = (t > 15.15 && t < 15.7) ? Math.sin(t * 90) * 1.5 : 0; ctx.translate(14 + bz, -14);
  ctx.fillStyle = '#0b0b14'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(-9, -19, 18, 38, 4); ctx.fill(); ctx.stroke();
  const sg = ctx.createLinearGradient(0, -17, 0, 17); sg.addColorStop(0, '#7fd8ff'); sg.addColorStop(1, '#2a7fe0'); ctx.fillStyle = sg; ctx.beginPath(); ctx.roundRect(-7, -16, 14, 32, 2); ctx.fill();
  ctx.restore();
}
function drawArm(ctx, A, p, t, far) {
  const sleeve = far ? [HC.hoodDk, '#162646', HC.hoodDk] : [HC.hoodDk, HC.hood, HC.hoodLt];
  limb(ctx, A.sh, A.el, 25, 23, ...sleeve);
  limb(ctx, A.el, A.wr, 22, 18, ...sleeve);
  // franja del puño
  const dx = A.wr[0] - A.el[0], dy = A.wr[1] - A.el[1], L = Math.hypot(dx, dy) || 1;
  const cx = A.wr[0] - dx / L * 4, cy = A.wr[1] - dy / L * 4;
  limb(ctx, [cx - dx / L * 8, cy - dy / L * 8], [cx, cy], 20, 19, HC.hoodDk, far ? HC.hoodDk : HC.hood, HC.hoodDk);
  if (!far && p.glow > .02) { // venas Hexa brillantes bajo la manga/mano
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const r = rng(Math.floor(t * 18));
    for (const [a, b] of [[A.el, A.wr], [A.sh, A.el]]) {
      ctx.strokeStyle = `rgba(255,140,50,${.9 * p.glow})`; ctx.lineWidth = 2.4; ctx.shadowColor = '#ff5a1e'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.moveTo(a[0], a[1]);
      for (let i = 1; i <= 5; i++) { const u = i / 5; ctx.lineTo(lerp(a[0], b[0], u) + (r() - .5) * 8, lerp(a[1], b[1], u) + (r() - .5) * 8); } ctx.stroke();
    }
    ctx.restore();
  }
  drawHand(ctx, A.wr, A.el, p.open, p.glow, t);
  if (!far && p.phone > .3) { drawPhone(ctx, A.wr, A.el, p, t); const pw = p.phone; ctx.save(); ctx.globalCompositeOperation = 'lighter'; const gx = A.wr[0] + 10, gy = A.wr[1] - 20; const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, 70); g.addColorStop(0, `rgba(120,200,255,${.35 * pw})`); g.addColorStop(1, 'rgba(120,200,255,0)'); ctx.fillStyle = g; ctx.fillRect(gx - 70, gy - 70, 140, 140); ctx.restore(); }
}
function drawTorso(ctx, sk, p) {
  const h = sk.hip, s = sk.sh;
  // mochila
  if (HC.hasPack !== false) { ctx.save(); ctx.translate(lerp(h[0], s[0], .55), lerp(h[1], s[1], .55)); ctx.rotate(sk.lean);
  ctx.fillStyle = HC.packDk; ctx.strokeStyle = HC.ink; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.roundRect(-44, -44, 34, 84, 12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = HC.pack; ctx.beginPath(); ctx.roundRect(-40, -40, 22, 76, 9); ctx.fill();
  ctx.fillStyle = HC.accent; ctx.fillRect(-36, -6, 14, 5); ctx.restore(); }
  // pantalón cadera
  limb(ctx, [h[0], h[1] - 4], [h[0] + 1, h[1] + 14], 44, 42, HC.jeansDk, HC.jeans, HC.jeansDk);
  // torso: sudadera
  limb(ctx, [h[0], h[1] + 2], s, 46, 52, HC.hoodDk, HC.hood, HC.hoodLt);
  // bolsillo canguro y cordones
  ctx.save(); ctx.translate(lerp(h[0], s[0], .32), lerp(h[1], s[1], .32)); ctx.rotate(sk.lean);
  ctx.strokeStyle = 'rgba(8,12,28,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-4, 6); ctx.quadraticCurveTo(14, 16, 22, 2); ctx.stroke();
  if (HC.hasHood !== false) { ctx.strokeStyle = HC.accent; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(18, -46); ctx.lineTo(19, -30); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(23, -46); ctx.lineTo(24, -32); ctx.stroke(); }
  ctx.restore();
  // capucha amontonada
  const nk = sk.neck; ctx.fillStyle = HC.hood; ctx.strokeStyle = HC.ink; ctx.lineWidth = 2.2;
  if (HC.hasHood !== false) { ctx.beginPath(); ctx.ellipse(lerp(s[0], nk[0], .35) - 5, lerp(s[1], nk[1], .2) - 2, 24, 13, sk.lean - .2, 0, TAU); ctx.fill(); ctx.stroke(); }
}
function drawHead(ctx, sk, p, F, t) {
  // F: {blink, mouthOpen, sway:[x,y]}
  const [hx, hy] = sk.head;
  // cuello
  limb(ctx, sk.sh, [hx - 2, hy + 18], 20, 19, HC.skinDk, HC.skinSh, HC.skinSh, false);
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(sk.headA); { const hs = HC.headScale || 1; ctx.translate(0, -(hs - 1) * 16); ctx.scale(hs, hs); }
  const sx = F.sway[0], sy = F.sway[1];
  const hair = ctx.createLinearGradient(-30, -50, 30, 10); hair.addColorStop(0, HC.hair2); hair.addColorStop(1, HC.hair);
  // pelo trasero
  if (HC.hairStyle === 'wavy') {
  ctx.fillStyle = HC.hair; ctx.strokeStyle = HC.ink; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-34, -20);
  ctx.bezierCurveTo(-52 + sx * .4, -4, -50 + sx, 18 + sy, -40 + sx * 1.3, 32 + sy);
  ctx.quadraticCurveTo(-30 + sx * 1.2, 40 + sy, -22 + sx, 30); ctx.lineTo(0, 10); ctx.lineTo(10, -30); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (HC.hairStyle === 'long') {
    ctx.fillStyle = HC.hair; ctx.strokeStyle = HC.ink; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-34, -26); ctx.bezierCurveTo(-62 + sx * .5, 0, -64 + sx, 56 + sy, -46 + sx * 1.2, 96 + sy); ctx.quadraticCurveTo(-22 + sx, 104 + sy, -4 + sx, 74); ctx.lineTo(8, 0); ctx.lineTo(10, -34); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.fillStyle = HC.hair; ctx.strokeStyle = HC.ink; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(-26, -4, 14, 24, 0, 0, TAU); ctx.fill(); ctx.stroke();
  }
  // cabeza
  const sg = ctx.createLinearGradient(-30, -44, 40, 46); sg.addColorStop(0, '#f0cdb4'); sg.addColorStop(.55, HC.skin); sg.addColorStop(1, HC.skinSh);
  ctx.fillStyle = sg; ctx.beginPath();
  ctx.moveTo(-34, -8); ctx.bezierCurveTo(-36, -34, -12, -46, 10, -44); ctx.bezierCurveTo(30, -42, 42, -26, 42, -6); ctx.bezierCurveTo(42, 6, 41, 14, 38, 20);
  ctx.bezierCurveTo(34, 36, 20, 44, 4, 43); ctx.bezierCurveTo(-14, 42, -32, 30, -34, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
  // nariz
  ctx.fillStyle = HC.skin; ctx.beginPath(); ctx.moveTo(41, -4); ctx.quadraticCurveTo(52, 8, 43, 12); ctx.quadraticCurveTo(40, 12, 40, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
  // oreja
  ctx.fillStyle = HC.skinSh; ctx.beginPath(); ctx.ellipse(-8, 6, 6.5, 9.5, .1, 0, TAU); ctx.fill(); ctx.stroke();
  // rubor
  const bl = ctx.createRadialGradient(24, 16, 0, 24, 16, 11); bl.addColorStop(0, 'rgba(235,120,120,.5)'); bl.addColorStop(1, 'rgba(235,120,120,0)'); ctx.fillStyle = bl; ctx.fillRect(10, 4, 30, 24);
  if (HC.beard) { ctx.save(); ctx.fillStyle = 'rgba(30,22,18,.38)'; ctx.beginPath(); ctx.moveTo(-8, 14); ctx.quadraticCurveTo(20, 18, 40, 16); ctx.quadraticCurveTo(38, 36, 22, 42); ctx.quadraticCurveTo(-6, 42, -8, 14); ctx.fill(); ctx.strokeStyle = 'rgba(30,22,18,.6)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(20, 21); ctx.quadraticCurveTo(30, 18, 40, 20); ctx.stroke(); ctx.restore(); }
  // ojos
  const eye = (cx, cy, rx, ry, near) => {
    const open = clamp(1 - F.blink + p.eyeW * .25, .04, 1.2);
    ctx.save(); ctx.translate(cx, cy);
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry * Math.min(1, open), 0, 0, TAU); ctx.save(); ctx.clip();
    ctx.fillStyle = '#fbf8f6'; ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
    const ix = clamp(p.lookX, -1, 1) * rx * .45 + (near ? 0 : 1), iy = clamp(p.lookY, -1, 1) * ry * .4, ir = near ? 6 : 4.6;
    const ic = mixHex(['#3a2418', '#ff8a2a'], p.glow); ctx.fillStyle = ic; ctx.beginPath(); ctx.arc(ix, iy, ir, 0, TAU); ctx.fill();
    ctx.fillStyle = '#0d0707'; ctx.beginPath(); ctx.arc(ix, iy, ir * .5, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.arc(ix - ir * .35, iy - ir * .4, ir * .32, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#150c0b'; ctx.lineWidth = near ? 3 : 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry * Math.min(1, open), 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    if (near) { ctx.beginPath(); ctx.moveTo(-rx + 1, -ry * .3); ctx.lineTo(-rx - 4, -ry * .65); ctx.stroke(); }
    if (p.glow > .05) { ctx.restore(); glow(ctx, cx, cy, 22, [255, 120, 40], .55 * p.glow); return; }
    ctx.restore();
  };
  eye(19, -4, 9.2, 10.6, true); eye(35.5, -5, 5.6, 9.4, false);
  if (p.tear > .05) {
    ctx.save(); ctx.strokeStyle = `rgba(215,70,90,${.45 * p.tear})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(19, -4, 11, 12.5, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = `rgba(190,230,255,${.75 * p.tear})`; ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(19, 8); ctx.quadraticCurveTo(24, 20, 26, 34); ctx.stroke();
    for (let i = 0; i < 3; i++) { const u = ((t * 1.3 + i / 3) % 1); const tx = lerp(20, 27, u), ty = lerp(8, 40, u * u); ctx.fillStyle = `rgba(200,235,255,${.9 * p.tear * (1 - u * .6)})`; ctx.beginPath(); ctx.ellipse(tx, ty, 3.2, 4.6, 0, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  // cejas
  const brow = (cx, cy, len, inner, near) => {
    const raise = p.brow * 7, ang = -p.brow * .12, innerDown = p.brow < 0 ? -p.brow * 7 : 0, innerUp = p.sad * 8;
    const ox = cx - len / 2, ix = cx + len / 2; // extremo exterior (atrás) e interior (hacia nariz)
    const oy = cy - raise + p.sad * 2 + (p.brow < 0 ? -1 : 0), iy = cy - raise + innerDown - innerUp * (near ? 0 : 0) * 0;
    ctx.strokeStyle = HC.hair; ctx.lineWidth = near ? 5 : 4; ctx.lineCap = 'round';
    const a = near ? [ox, oy - innerUp * .2 + ang * 10] : [ox, oy - innerUp * .2];
    const bpt = [ix, iy - (inner ? 0 : 0)];
    // inner raised (triste) / lowered (enojo)
    a[1] += 0; bpt[1] += -innerUp * .8 + 0;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo((a[0] + bpt[0]) / 2, Math.min(a[1], bpt[1]) - 3, bpt[0], bpt[1]); ctx.stroke();
  };
  brow(19, -23, 20, true, true); brow(35, -23, 11, true, false);
  // boca
  const mo = F.mouthOpen, sm2 = p.smile;
  ctx.save(); ctx.translate(30, 27);
  if (mo > .08) {
    const wob = p.cry > .2 ? Math.sin(t * 34) * 1.4 * p.cry : 0, h = 2 + mo * 15 + wob, w = 10 - mo * 2 + Math.max(0, sm2) * 3 + wob * .5;
    ctx.fillStyle = '#5a1b22'; ctx.strokeStyle = HC.ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-w, -1 - sm2 * 2); ctx.quadraticCurveTo(0, -3 - sm2 * 3, w, -1 - sm2 * 2); ctx.quadraticCurveTo(w * .7, h, 0, h + 1); ctx.quadraticCurveTo(-w * .7, h, -w, -1 - sm2 * 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.clip(); ctx.fillStyle = '#fff'; ctx.fillRect(-w, -3, w * 2, 4.5); ctx.fillStyle = '#d4606c'; ctx.beginPath(); ctx.ellipse(0, h + 1, w * .6, h * .4, 0, 0, TAU); ctx.fill(); ctx.restore();
  } else {
    ctx.strokeStyle = '#8c4a45'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.quadraticCurveTo(0, 2 + sm2 * 7 + (p.cry > .2 ? Math.sin(t * 34) * 1.6 * p.cry : 0), 9, -1 - sm2 * 2); ctx.stroke();
  }
  ctx.restore();
  // ----- pelo frontal -----
  ctx.fillStyle = hair; ctx.strokeStyle = HC.ink; ctx.lineWidth = 2.2;
  if (HC.hairStyle === 'wavy') {
  const bump = (x, y, r, k) => { ctx.beginPath(); ctx.arc(x + sx * k, y + sy * k * .5, r, 0, TAU); ctx.fill(); ctx.stroke(); };
  ctx.beginPath(); ctx.ellipse(-4 + sx * .2, -26, 44, 26, -.05, 0, TAU); ctx.fill();
  bump(-30, -26, 15, .5); bump(-14, -42, 16, .3); bump(8, -46, 16, .2); bump(28, -38, 14, .3); bump(38, -24, 9, .5);
  ctx.beginPath(); ctx.ellipse(-4 + sx * .2, -26, 44, 26, -.05, 0, TAU); ctx.fill();
  // flequillo ondulado
  ctx.beginPath(); ctx.moveTo(-36, -22); ctx.lineTo(-36, -34); ctx.bezierCurveTo(-10, -52, 32, -50, 44, -22);
  ctx.quadraticCurveTo(40 + sx, -9 + sy, 33 + sx * .8, -20); ctx.quadraticCurveTo(31 + sx, -4 + sy, 22 + sx * .8, -20);
  ctx.quadraticCurveTo(18 + sx, -2 + sy, 9 + sx * .6, -18); ctx.quadraticCurveTo(4 + sx, -6 + sy, -6 + sx * .4, -18);
  ctx.quadraticCurveTo(-14 + sx * .4, -4 + sy, -22, -16); ctx.quadraticCurveTo(-30, -14, -36, -22); ctx.closePath(); ctx.fill();
  // mechón lateral
  ctx.beginPath(); ctx.moveTo(-26, -20); ctx.bezierCurveTo(-30 + sx * .4, 0, -24 + sx * .8, 16 + sy, -14 + sx, 20 + sy); ctx.quadraticCurveTo(-18 + sx, 8, -12, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (HC.hairStyle === 'long') {
    ctx.beginPath(); ctx.moveTo(-38, -10); ctx.bezierCurveTo(-46, -46, -12, -58, 14, -54); ctx.bezierCurveTo(34, -50, 46, -34, 44, -16); ctx.quadraticCurveTo(30 + sx * .5, -36, 10, -30); ctx.quadraticCurveTo(-8, -24, -20, -6); ctx.quadraticCurveTo(-28 + sx * .4, 4, -30 + sx, 26 + sy); ctx.lineTo(-38, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-22, -16); ctx.bezierCurveTo(-28 + sx * .4, 8, -24 + sx * .8, 34 + sy, -16 + sx, 46 + sy); ctx.quadraticCurveTo(-12 + sx, 24, -10, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(-36, -14); ctx.bezierCurveTo(-40, -40, -14, -52, 12, -50); ctx.bezierCurveTo(32, -48, 44, -32, 43, -18); ctx.quadraticCurveTo(36, -30, 24, -27); ctx.quadraticCurveTo(8, -32, -6, -26); ctx.quadraticCurveTo(-22, -24, -27, -12); ctx.quadraticCurveTo(-30, -6, -36, -14); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (HC.hairStyle === 'cap') { ctx.fillStyle = HC.capCol; ctx.beginPath(); ctx.moveTo(-38, -18); ctx.bezierCurveTo(-42, -52, -10, -60, 16, -56); ctx.bezierCurveTo(36, -52, 46, -36, 45, -18); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(38, -24); ctx.quadraticCurveTo(66, -26, 72, -14); ctx.quadraticCurveTo(52, -14, 42, -14); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  }
  if (HC.hairStyle !== 'cap') {
  // brillos
  ctx.strokeStyle = HC.hairHi; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.globalAlpha = .75;
  for (const [a, b, c, d, e, f2] of [[-22, -40, -6, -50, 10, -46], [4, -42, 18, -48, 30, -38], [-34, -24, -30, -36, -20, -42]]) { ctx.beginPath(); ctx.moveTo(a, b); ctx.quadraticCurveTo(c, d, e, f2); ctx.stroke(); }
  ctx.globalAlpha = 1; }
  ctx.restore();
}
function mixHex(pair, t) {
  const h = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), a = h(pair[0]), b = h(pair[1]);
  return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`;
}

const _charCv = document.createElement('canvas'); _charCv.width = 640; _charCv.height = 640;
/**
 * Dibuja a Hensel en el contexto principal.
 * S: {x,y(suelo),dir,scale,pose,dist,walk,reachWorld:[x,y],lights:[{x,y,col,r,a}],amb:[r,g,b,a],voice(0..1),t,alpha}
 */
function drawHensel(ctx, S) {
  const _snap = Object.assign({}, HC); if (S.style) Object.assign(HC, S.style);
  const t = S.t, dir = S.dir || 1, sc = S.scale || 1;
  const reachL = S.reachWorld ? [(S.reachWorld[0] - S.x) * dir / sc, (S.reachWorld[1] - S.y) / sc] : [0, 0];
  const mk = tt => solveHensel({ pose: S.poseFn(tt), dist: S.distFn(tt), walk: S.walkFn(tt), reachX: reachL[0], reachY: reachL[1] }, tt);
  const sk = mk(t), skPrev = mk(t - .09), p = S.poseFn(t);
  const F = { // parpadeo + habla
    blink: Math.max(p.shut || 0, (() => { const c = (t * 0.36 + (S.seed || 0)) % 1, b = (S.blinkSeed || 0); const k = (t + (S.seed || 0)) % 3.1; return k < .14 ? Math.sin(k / .14 * Math.PI) : 0; })()),
    mouthOpen: p.mouth >= 0 ? p.mouth : (S.voice || 0) * .85,
    sway: [clamp((skPrev.head[0] - sk.head[0]) * 1.1, -14, 14), clamp((skPrev.head[1] - sk.head[1]) * .9 + Math.sin(t * 2.2) * .8, -10, 10)],
  };
  const cv = _charCv, c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 640, 640);
  const OX = 320, OY = 540;
  c.translate(OX, OY);
  const lie = p.lie || 0, LIE_ANG = -lie * 1.52, LIE_DY = lie * 118;
  if (lie > 0) { c.translate(0, LIE_DY); c.translate(0, -DIM.hipH); c.rotate(LIE_ANG); c.translate(0, DIM.hipH); }
  const L = sk.legs;
  // orden: pierna lejana, brazo lejano, torso, pierna cercana, cabeza, brazo cercano
  const leg = (l, far) => {
    const col = far ? [HC.jeansDk, '#1b2848', HC.jeansDk] : [HC.jeansDk, HC.jeans, '#3f5a96'];
    limb(c, sk.hip, l.knee, 40, 33, ...col); limb(c, l.knee, l.ankle, 32, 25, ...col);
    drawShoe(c, l.ankle, l.ang, far);
  };
  leg(L.f, true);
  drawArm(c, sk.arms.f, p, t, true);
  drawTorso(c, sk, p);
  leg(L.n, false);
  drawHead(c, sk, p, F, t);
  drawArm(c, sk.arms.n, p, t, false);
  // iluminación: tinte ambiente + luces puntuales (luz de rebote sobre la silueta)
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop';
  if (S.amb) { c.fillStyle = `rgba(${S.amb[0]},${S.amb[1]},${S.amb[2]},${S.amb[3]})`; c.fillRect(0, 0, 640, 640); }
  for (const l of S.lights || []) {
    const lx = ((l.x - S.x) * dir) / sc + OX, ly = (l.y - S.y) / sc + OY, g = c.createRadialGradient(lx, ly, 0, lx, ly, l.r / sc);
    g.addColorStop(0, rgba(l.col, l.a)); g.addColorStop(1, rgba(l.col, 0)); c.fillStyle = g; c.fillRect(0, 0, 640, 640);
  }
  c.restore();
  // sombra de contacto
  ctx.save(); ctx.translate(S.x, S.y);
  const shW = (70 + (S.walk || 0) * 8) * sc, sg = ctx.createRadialGradient(0, 0, 0, 0, 0, shW);
  sg.addColorStop(0, 'rgba(0,0,0,.55)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save(); ctx.scale(1, .16); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, shW, 0, TAU); ctx.fill(); ctx.restore();
  ctx.translate(0, -(S.lift || 0)); ctx.globalAlpha = S.alpha ?? 1; ctx.scale(dir * sc, sc);
  if (S.glowAura > 0) { glow(ctx, 0, -170, 220, S.auraCol || [255, 90, 30], S.glowAura * .6); }
  ctx.drawImage(cv, -OX, -OY);
  ctx.restore();
  Object.assign(HC, _snap);
  return { sk, dir, sc, world: pt => { let [px, py] = pt; if (lie > 0) { const hy = -DIM.hipH, dx = px, dy = py - hy, co = Math.cos(LIE_ANG), si = Math.sin(LIE_ANG); px = dx * co - dy * si; py = dx * si + dy * co + hy + LIE_DY; } return [S.x + px * dir * sc, S.y + py * sc]; } };
}

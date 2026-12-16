// HEXA · Capítulo 1 "La Luz Roja" — Hensel de niño. Formato vertical 9:16 (720x1280 lógicos)
const SW = 720, SH = 1280, FPS = 24;
let TL, VM, MAN, LOGO, cv, cx;
const ORANGE = [255, 110, 40], RED = [255, 50, 40];

// ---------- poses extra ----------
Object.assign(POSES, {
  crouch: { lean: .3, head: .14, drop: 80, fxN: 28, fxF: -2, nSh: .95, nEl: .8, fSh: .8, fEl: .8, smile: 1, brow: .4, mouth: -1, armLock: 1, lookY: .5 },
  happy: { lean: .02, head: -.05, brow: .5, smile: 1, nSh: .3, nEl: .5, fSh: .2, fEl: .4, lookY: .4 },
  throwBall: { lean: .1, head: .02, brow: .4, smile: .9, nSh: 2.2, nEl: .1, fSh: .5, fEl: .5, armLock: 1, drop: 62, fxN: 68, fxF: 58, lookX: 1 },
  sitGround: { lean: .05, head: .3, brow: .5, sad: .9, tear: .8, cry: .6, smile: -.7, nSh: .5, nEl: .7, fSh: .3, fEl: .5, armLock: 1, drop: 122, fxN: 108, fxF: 96, lookY: .5, shut: .25 },
  wonder: { lean: -.05, head: -.14, brow: .9, eyeW: 1, nSh: .15, nEl: .3, fSh: .05, fEl: .2, smile: 0, mouth: .25, lookX: .9, lookY: -.6, tear: .4 },
  stand: {},
});
POSES.hugCry = Object.assign({}, POSES.hugDog, { tear: .85, cry: .5, brow: .6, sad: .9 });
POSES.hugSmile = Object.assign({}, POSES.hugDog, { tear: .7, smile: .8, sad: .3, brow: .5 });

// ---------- estilos ----------
const S_KID = { hasPack: false, headScale: 1.34, hairStyle: 'wavy' };
const S_KID_PACK = Object.assign({}, S_KID, { hasPack: true });
const S_B1 = { skin: '#eac2a0', skinSh: '#c8967a', skinDk: '#a07058', hair: '#d8b04a', hairStyle: 'cap', capCol: '#c8302c', hood: '#c8442c', hoodLt: '#e06040', hoodDk: '#782418', jeans: '#3c4866', jeansDk: '#202a44', hasPack: false, hasHood: true, headScale: 1.3, shoe: '#e8e8ee' };
const S_B2 = { skin: '#c99372', skinSh: '#a8735a', skinDk: '#845646', hair: '#1b1410', hairStyle: 'short', hood: '#e2b53c', hoodLt: '#f2cd60', hoodDk: '#9c7620', jeans: '#4a4f60', jeansDk: '#2a2d3a', hasPack: false, hasHood: true, headScale: 1.3, shoe: '#d0d6dc' };
const S_PAPA = { skin: '#d4a280', skinSh: '#b27e5e', skinDk: '#8a5c44', hair: '#171210', hairStyle: 'short', beard: 1, hood: '#6c717e', hoodLt: '#8a8f9c', hoodDk: '#454852', jeans: '#2c3856', jeansDk: '#182038', hasPack: false, hasHood: false, headScale: 1, shoe: '#2e2e36', shoeDk: '#1c1c22', sole: '#555' };
const S_MAMA = { skin: '#dcae8c', skinSh: '#b98664', skinDk: '#92644c', hair: '#2a1a14', hairStyle: 'long', hood: '#8d5eab', hoodLt: '#a97ac8', hoodDk: '#5a3a72', jeans: '#3a3c56', jeansDk: '#20223a', hasPack: false, hasHood: false, headScale: 1, shoe: '#dccdb8', shoeDk: '#a89a86', sole: '#8a7a6a' };

// ---------- pistas de movimiento ----------
function track(keys) {
  const dt = 1 / 96, N = Math.ceil(135 / dt), d = new Float32Array(N + 1); let prev = K(keys, 0);
  for (let i = 1; i <= N; i++) { const x = K(keys, i * dt); d[i] = d[i - 1] + Math.abs(x - prev); prev = x; }
  return { x: t => K(keys, t), v: t => Math.abs(K(keys, t + .03) - K(keys, t - .03)) / .06, d: t => { const u = clamp(t, 0, 134.9) / dt, i = Math.floor(u); return lerp(d[i], d[i + 1], u - i); } };
}
const L = 'lin';
const KID = {
  x: track([[0, 360], [13.9, 360], [18.4, 60, L], [22.4, 400], [33.2, 400], [33.6, 340, 'out'], [37.0, 340], [37.4, 330], [40.3, -80, L], [40.4, 60], [43.6, 360], [55.0, 360], [55.4, 340], [57.0, -80, L], [57.8, 360], [68.7, 360], [68.9, 1300], [73.0, 810, L], [76.9, 810], [77.2, 870, 'out'], [91.2, 870], [92.6, 1170, 'in'], [94.5, 1170], [94.6, 80], [97.0, 600], [102.4, 640], [130, 640]]),
  dir: t => (t < 37.4 ? 1 : t < 40.4 ? -1 : t < 55.4 ? 1 : t < 57.4 ? -1 : t < 68.8 ? 1 : t < 91.2 ? -1 : 1),
  pose: [[0, 'sitBed'], [4, 'sitBed'], [7.0, 'hugDog'], [9.0, 'hugCry'], [13.9, 'hugCry'],
    [18.4, 'sadWalk'], [22.4, 'sadWalk'], [23.2, 'sadStand'], [28.0, 'sadStand'], [28.6, 'plead'], [32.0, 'plead'], [33.1, 'plead'], [33.6, 'startled'], [34.6, 'shamed'], [36.0, 'shamed'], [37.4, 'sadWalk'], [40.3, 'sadWalk'],
    [40.4, 'happy'], [41.0, 'walk'], [43.4, 'walk'], [43.9, 'crouch', 'out'], [47.0, 'crouch'], [48.0, 'happy'], [48.8, 'sadStand'], [52.0, 'sadStand'], [53.0, 'cryHands'], [55.0, 'cryHands'], [55.6, 'sadWalk'], [57.0, 'sadWalk'],
    [57.8, 'hugDog'], [60.3, 'hugDog'], [60.8, 'throwBall'], [61.3, 'playSit'], [63.0, 'playSit'], [63.8, 'hugSmile'], [67.8, 'hugSmile'],
    [68.8, 'sadWalk'], [73.0, 'sadStand'], [73.2, 'plead'], [76.7, 'plead'], [76.95, 'hitCheek', 'out'], [78.0, 'hitCheek'], [80.0, 'sob'], [86.2, 'sob'], [86.4, 'cryHands'], [91.0, 'cryHands'], [91.3, 'sadWalk'],
    [94.6, 'sadWalk'], [97.2, 'sadWalk'], [97.8, 'sitGround', 'out'], [101.2, 'sitGround'], [102.0, 'wonder'], [103.6, 'wonder'], [105.0, 'wonder'], [130, 'wonder']],
};
const BULLY1 = { x: track([[18.4, 740], [24.8, 740], [26.2, 600, 'out'], [33.0, 600], [33.5, 520, 'in'], [33.9, 520], [36.6, 640], [39.6, 1500]]), dir: t => (t < 36.6 ? -1 : 1) };
const BULLY2 = { x: track([[18.4, 830], [31.8, 830], [33.0, 760], [36.6, 780], [39.6, 1500]]), dir: t => (t < 36.6 ? -1 : 1) };
const PAPA = { x: track([[0, 1500], [40.4, 780], [57.0, 780], [68.8, 640], [73.0, 640], [76.0, 655], [77.0, 700, 'in'], [94.6, 700]]), dir: t => (t < 40.4 ? 1 : t < 57.5 ? 1 : t < 76.1 ? -1 : 1) };
const MAMA = { x: track([[0, 1500], [40.4, 990], [57.0, 990], [68.8, 420], [73.2, 430], [75.0, 520], [94.6, 520]]), dir: t => (t < 57.5 ? -1 : 1) };

// poses de los adultos y niños secundarios
const PK_B1 = [[18.4, 'idle'], [19.2, 'laugh'], [21.0, 'mock'], [24.8, 'mock'], [26.2, 'yellPoint'], [28.0, 'mock'], [31.8, 'mock'], [32.4, 'laugh'], [33.0, 'swing', 'out'], [33.8, 'mock'], [34.8, 'laugh'], [36.6, 'laugh'], [37.0, 'walk'], [39.6, 'walk']];
const PK_B2 = [[18.4, 'idle'], [21.6, 'mock'], [22.4, 'laugh'], [24.0, 'laugh'], [27.8, 'mock'], [32.0, 'laugh'], [34.6, 'laugh'], [36.6, 'laugh'], [37.0, 'walk'], [39.6, 'walk']];
const PK_PAPA = [[0, 'idle'], [40.4, 'yell'], [49.0, 'yell'], [50.0, 'yellPoint'], [52.0, 'yell'], [55.0, 'yell'], [57.0, 'yell'], [68.8, 'yell'], [69.6, 'yellPoint'], [71.2, 'yell'], [72.6, 'backSwing'], [76.4, 'backSwing'], [76.8, 'swing', 'in'], [77.2, 'swing'], [78.4, 'shamed'], [80.0, 'shamed'], [85.9, 'shamed'], [94.6, 'shamed']];
const PK_MAMA = [[0, 'idle'], [40.4, 'yell'], [51.0, 'yell'], [52.2, 'yellPoint'], [54.0, 'cryHands'], [57.0, 'yell'], [68.8, 'yell'], [71.2, 'yellPoint'], [73.0, 'yell'], [76.8, 'gasp', 'in'], [78.0, 'gasp'], [79.0, 'cryHands'], [94.6, 'cryHands']];

const ids = { H: ['h00', 'h01', 'h02', 'h03', 'h04', 'h05', 'h06', 'h07', 'h08', 'h09', 'h10'], B1: ['b01', 'b03'], B2: ['b02', 'b04'], P: ['p01', 'p02', 'p03'], M: ['m01', 'm02', 'm03', 'm04'], N: ['n01', 'n02', 'n03'] };
const amp = (list, t) => { for (const id of list) { const st = TL.voice[id]; const i = Math.floor((t - st) * FPS); const e = VM[id].env; if (i >= 0 && i < e.length) return Math.min(1, e[i]); } return 0; };
const CAP_WHO = { n: ['NARRADOR', '#e8e8ff'], h: ['HENSEL', '#7ff0e0'], p: ['PAPÁ', '#ffb36b'], m: ['MAMÁ', '#ff8ac6'], b: ['COMPAÑERO', '#ff6a6a'] };

// ---------- actores ----------
function lightsFor(scene, t, x) {
  if (scene === 'bed') return { amb: [30, 30, 90, .1], lights: [{ x: 609, y: GROUND - 130, col: [255, 190, 110], r: 420, a: .32 }] };
  if (scene === 'school') return { amb: [255, 150, 90, .07], lights: [{ x: 1000, y: 400, col: [255, 180, 100], r: 900, a: .3 }] };
  if (scene === 'dayliving') return { amb: [255, 200, 150, .04], lights: [{ x: 640, y: 285, col: [255, 200, 130], r: 500, a: .22 }] };
  if (scene === 'nightliving') return { amb: [30, 30, 90, .16], lights: [{ x: 640, y: 285, col: [255, 190, 120], r: 520, a: .34 }] };
  const red = redAmt(t); return { amb: [20, 30, 90, .16], lights: [{ x: 1110, y: 470, col: [255, 60, 40], r: 700, a: .5 * red }, { x: 570, y: 40, col: [120, 150, 255], r: 600, a: .14 }] };
}
const redAmt = t => K([[103.2, 0], [105.4, 1, 'out']], t);
function drawPerson(a, t, scene, style, scale, extra = {}) {
  const { amb, lights } = lightsFor(scene, t);
  return drawHensel(cx, {
    x: a.x.x(t), y: extra.y ?? GROUND, dir: a.dir(t), scale, t, style, seed: extra.seed || 0,
    poseFn: tt => { const q = extra.pose ? poseAt(extra.pose, tt) : poseAt(a.pose, tt); return extra.mod ? extra.mod(q, tt) : q; },
    distFn: tt => a.x.d(tt), walkFn: tt => clamp(a.x.v(tt) / 90), reachWorld: [0, 0], lights, amb, voice: extra.voice ?? 0, lift: extra.lift || 0,
  });
}
// perrito
function dogAt(t) {
  if (t < 13.9) return { x: 462, y: GROUND - 50, dir: -1, mode: 'sit', wag: .5, look: .3, mouth: 0, scene: 'bed' };
  if (t >= 40.4 && t < 57.8) {
    const dx = track([[40.4, 1000], [40.6, 1000], [42.5, 470, 'out'], [55.2, 470], [55.6, 450], [57.2, -80, L]]);
    let mode = 'run', lift = 0, mouth = .6, wag = 1.8, look = 0;
    if (t < 42.6) { mode = 'run'; } else if (t < 47) { mode = 'jump'; lift = 26 * Math.abs(Math.sin(t * 6.5)); } else if (t < 55.4) { mode = 'sit'; mouth = t > 49 && t < 55 ? 0 : .5; wag = t > 49 && t < 55 ? .1 : 1.4; look = t > 49 && t < 55 ? .6 : .3; } else { mode = 'walk'; mouth = 0; wag = .6; }
    return { x: dx.x(t), y: GROUND, dir: -1, mode, lift, mouth, wag, look, phase: dx.d(t) / 70, scene: 'dayliving', seed: 2 };
  }
  if (t >= 57.8 && t < 68.8) {
    const bx = track([[57.8, 540], [61.1, 540], [61.9, 820, 'out'], [62.1, 820], [63.5, 520, 'out'], [68.8, 520]]);
    const going = t > 61.0 && t < 62.0, back = t >= 62.1 && t < 63.6;
    return { x: bx.x(t), y: GROUND, dir: going ? 1 : -1, mode: going || back ? 'run' : 'sit', wag: 1.8, look: .35, mouth: going || back ? .5 : .3, phase: bx.d(t) / 70, scene: 'bed', ball: back ? 'mouth' : null, seed: 1 };
  }
  if (t >= 68.8 && t < 94.6) {
    const dx = track([[68.8, 1400], [71.2, 1400], [73.4, 930, 'out'], [76.9, 930], [77.4, 960], [91.2, 960], [92.4, 1220, 'in'], [94.5, 1220]]);
    const shock = t > 76.8, bark = (t > 77.4 && t < 78.6) || (t > 83 && t < 84);
    return { x: dx.x(t), y: GROUND, dir: t < 91.2 ? -1 : 1, mode: dx.v(t) > 40 ? 'walk' : (shock ? 'sit' : 'sit'), phase: dx.d(t) / 70, wag: shock ? .1 : .4, look: .4, mouth: bark ? .8 : 0, brow: shock ? 1 : 0, scene: 'nightliving', seed: 3 };
  }
  if (t >= 94.6) {
    const dx = track([[94.6, -40], [96.8, 520, 'out'], [130, 520]]);
    const cow = t > 106;
    return { x: dx.x(t), y: GROUND, dir: 1, mode: dx.v(t) > 50 ? 'run' : 'sit', phase: dx.d(t) / 70, wag: t < 105 ? .7 : 0, look: t > 100.4 ? .8 : .4, mouth: (t > 106 && t < 108.4) ? .8 : (t > 98 && t < 100 ? .35 : 0), earTwitch: cow ? 1 : 0, brow: cow ? 1 : 0, scene: 'back', seed: 4 };
  }
  return null;
}
function drawPeluchin(t, scale = .86) {
  const d = dogAt(t); if (!d) return;
  const { amb, lights } = lightsFor(d.scene, t);
  drawDog(cx, Object.assign({ t, scale, amb, lights }, d));
  if (d.ball === 'mouth') { cx.fillStyle = '#e04040'; cx.beginPath(); cx.arc(d.x - 58 * scale, d.y - 38 * scale, 7, 0, TAU); cx.fill(); }
}

// ---------- cámara ----------
function withCam(cam, fn) {
  const hh = 1.2 * Math.sin(cam.t * 1.3) + 1.0 * Math.sin(cam.t * 2.9), hv = 1.0 * Math.sin(cam.t * 1.7 + 1) + .9 * Math.sin(cam.t * 3.3);
  const sh = (cam.shake || 0), r = rng(Math.floor(cam.t * 30) + 3), sc = (SH / 900) * cam.z;
  cx.save(); cx.translate(SW / 2 + hh + (r() - .5) * sh, SH / 2 + hv + (r() - .5) * sh); cx.rotate((cam.rot || 0)); cx.scale(sc, sc); cx.translate(-cam.x, -cam.y); fn(); cx.restore();
}
const shakeAt = t => { let s = 0; for (const [t0, a, d] of [[76.85, 30, .7], [3.4, 5, .5], [6.7, 5, .5], [49, 5, .4], [69.6, 5, .4], [71.2, 5, .4], [102.6, 18, 1.4], [13.8, 14, .6]]) if (t >= t0 && t < t0 + d) s = Math.max(s, a * Math.pow(1 - (t - t0) / d, 2)); return s; };

// ---------- escenas ----------
function sceneCold(t, tBase = 0) {
  const cam = { t, x: K([[0, 560], [6, 500], [13.9, 400]], t), y: K([[0, 400], [13.9, 420]], t), z: K([[0, .8], [7, 1.15], [13.9, 1.75]], t), shake: shakeAt(t) };
  const shout = (t > 3.4 && t < 5.2) || (t > 6.7 && t < 9.0), flick = shout ? .55 + .45 * Math.abs(Math.sin(t * 14)) : 1;
  withCam(cam, () => {
    sceneBedroom(cx, { t, lamp: .7 * flick });
    drawPerson({ x: KID.x, dir: KID.dir, pose: KID.pose }, t, 'bed', S_KID, .74, { voice: amp(ids.H, t), seed: .4, y: GROUND - 50 });
    drawPeluchin(t);
  });
}
function sceneSchoolShot(t) {
  const cam = { t, x: K([[18.4, 330], [22.4, 420], [25, 560], [27.8, 560], [28.4, 420], [32.0, 430], [32.4, 700], [34.6, 600], [36.2, 450], [39.6, 300]], t), y: K([[18.4, 450], [28.4, 470], [32.4, 470], [36.2, 470]], t), z: K([[18.4, .95], [25, .95], [28.4, 1.65], [32.0, 1.7], [32.4, 1.35], [34.6, 1.1], [36.2, 1.6], [39.6, 1.35]], t), shake: shakeAt(t), rot: K([[32, 0], [33.4, .03], [35, 0]], t) };
  withCam(cam, () => {
    sceneSchool(cx, { t, camX: cam.x });
    // útiles tirados
    if (t > 33.2) for (const [dx, dy, c, rot] of [[0, 0, '#d94a4a', .2], [40, 6, '#4a8ad9', -.1], [-34, 8, '#e8c14a', .5], [70, 3, '#f0ece0', .1]]) { cx.save(); cx.translate(470 + dx, GROUND + 6 + dy); cx.rotate(rot); cx.fillStyle = c; cx.fillRect(-14, -3, 28, 6); cx.restore(); }
    const kid = drawPerson({ x: KID.x, dir: KID.dir, pose: KID.pose }, t, 'school', t < 33.3 ? S_KID_PACK : S_KID, .74, { voice: amp(ids.H, t), seed: .4 });
    drawPerson(BULLY1Act, t, 'school', S_B1, .82, { voice: amp(ids.B1, t), seed: 1.1 });
    drawPerson(BULLY2Act, t, 'school', S_B2, .8, { voice: amp(ids.B2, t), seed: 2.2 });
  });
}
const BULLY1Act = { x: BULLY1.x, dir: BULLY1.dir, pose: PK_B1 }, BULLY2Act = { x: BULLY2.x, dir: BULLY2.dir, pose: PK_B2 };
const PAPAAct = { x: PAPA.x, dir: PAPA.dir, pose: PK_PAPA }, MAMAAct = { x: MAMA.x, dir: MAMA.dir, pose: PK_MAMA };
function sceneHome(t) {
  const cam = { t, x: K([[40.4, 330], [44.0, 350], [48.8, 360], [49.2, 880], [52.0, 900], [52.4, 1000], [54.8, 990], [55.6, 440], [57.4, 300]], t), y: K([[40.4, 440], [48.8, 440], [49.2, 420], [52.4, 400], [55.6, 450]], t), z: K([[40.4, 1.2], [44.0, 1.65], [48.6, 1.5], [49.2, 1.05], [52.2, 1.2], [52.5, 1.45], [54.8, 1.4], [55.6, 1.5], [57.4, 1.5]], t), shake: shakeAt(t) };
  withCam(cam, () => {
    sceneLiving(cx, { t, night: 0, swing: t > 48.8 ? .5 : 0 });
    drawPerson(PAPAAct, t, 'dayliving', S_PAPA, 1.0, { voice: amp(ids.P, t), seed: 3 });
    drawPerson(MAMAAct, t, 'dayliving', S_MAMA, .96, { voice: amp(ids.M, t), seed: 4 });
    drawPerson({ x: KID.x, dir: KID.dir, pose: KID.pose }, t, 'dayliving', S_KID, .74, { voice: amp(ids.H, t), seed: .4 });
    drawPeluchin(t);
  });
}
function sceneBed2(t) {
  const cam = { t, x: K([[57.8, 560], [60.0, 560], [61.2, 640], [62.4, 600], [63.8, 440], [68.8, 400]], t), y: K([[57.8, 440], [63.8, 430], [68.8, 420]], t), z: K([[57.8, 1.15], [60.5, 1.15], [61.5, 1.05], [63.6, 1.2], [64.6, 2.0], [68.8, 2.2]], t), shake: shakeAt(t) };
  withCam(cam, () => {
    sceneBedroom(cx, { t, lamp: 1 });
    // pelota
    const tb = t - 60.8; let bx = -999, by = 0;
    if (t > 60.8 && t < 62.0) { const u = tb / .8; bx = lerp(430, 820, Math.min(1, u)); by = GROUND - 130 + (GROUND - 6 - (GROUND - 130)) * Math.min(1, u) - Math.sin(Math.min(1, u) * Math.PI) * 90 - (u > 1 ? Math.abs(Math.sin((tb - .8) * 9)) * 16 : 0); }
    if (bx > -900) { cx.fillStyle = '#e04040'; cx.beginPath(); cx.arc(bx, by - 8, 8, 0, TAU); cx.fill(); cx.fillStyle = 'rgba(255,255,255,.7)'; cx.beginPath(); cx.arc(bx - 3, by - 11, 2.4, 0, TAU); cx.fill(); }
    drawPerson({ x: KID.x, dir: KID.dir, pose: KID.pose }, t, 'bed', S_KID, .74, { voice: amp(ids.H, t), seed: .4, y: GROUND - 50 });
    drawPeluchin(t);
  });
}
function sceneNight(t) {
  const hit = t >= 76.85;
  const cam = { t, x: K([[68.8, 560], [72.8, 640], [73.4, 790], [76.4, 800], [76.85, 780], [78.0, 700], [80.2, 700], [86.2, 850], [91.2, 960], [93.0, 1120]], t), y: K([[68.8, 430], [73.4, 420], [78, 400], [86.2, 400], [91.2, 430]], t), z: K([[68.8, .85], [72.8, .9], [73.4, 1.35], [76.4, 1.5], [76.85, 1.7], [78.0, 1.2], [80.2, 1.05], [86.2, 1.6], [91.2, 1.25], [93, 1.2]], t), shake: shakeAt(t), rot: K([[76.8, 0], [77.0, -.03], [79, 0]], t) };
  withCam(cam, () => {
    const fr = K([[72.9, 0], [73.5, 1, 'in']], t);
    sceneLiving(cx, { t, night: 1, swing: t > 69.4 && t < 78 ? 1 : .15, frame: fr, lampFlick: (t > 69.6 && t < 72.8) || (t > 76.8 && t < 77.4) });
    drawPerson(MAMAAct, t, 'nightliving', S_MAMA, .96, { voice: amp(ids.M, t), seed: 4 });
    drawPerson(PAPAAct, t, 'nightliving', S_PAPA, 1.0, { voice: amp(ids.P, t), seed: 3 });
    drawPerson({ x: KID.x, dir: KID.dir, pose: KID.pose }, t, 'nightliving', S_KID, .74, { voice: amp(ids.H, t), seed: .4 });
    drawPeluchin(t);
  });
}
function sceneBackyardShot(t) {
  const red = redAmt(t), meteor = t >= 100.9 && t <= 103.2 ? (t - 100.9) / 2.3 : -1;
  const cam = { t, x: K([[94.6, 420], [97.2, 560], [100.8, 600], [101.5, 760], [103.4, 820], [105.5, 900], [108, 860], [112, 760], [130, 700]], t), y: K([[94.6, 440], [100.8, 470], [102.4, 330], [105.5, 400], [112, 450], [130, 450]], t), z: K([[94.6, 1.0], [97.2, 1.4], [100.8, 1.5], [102.4, 1.0], [105.5, 1.5], [108, 1.3], [112, 1.4], [130, 1.7]], t), shake: shakeAt(t) };
  withCam(cam, () => {
    sceneBackyard(cx, { t, camX: cam.x, red, meteor });
    drawPeluchin(t);
    drawPerson({ x: KID.x, dir: KID.dir, pose: KID.pose }, t, 'back', S_KID, .74, { voice: amp(ids.H, t), seed: .4 });
    // impacto del meteoro
    if (t > 103.2 && t < 104.6) { const u = t - 103.2; ring(cx, 1110, 470, u * 1400, 10, [255, 200, 150], clamp(1 - u * .9)); glow(cx, 1110, 470, 700 * (1 - u * .4), [255, 120, 80], clamp(1.1 - u)); }
  });
}
function logoScene(t) { // t en [6.0, 10.5] del reloj original del logo
  cx.fillStyle = '#050208'; cx.fillRect(0, 0, SW, SH);
  const u = t - 6.0, bg = cx.createRadialGradient(SW / 2, 560, 20, SW / 2, 560, 760); bg.addColorStop(0, '#1d0609'); bg.addColorStop(.5, '#0b0307'); bg.addColorStop(1, '#030106'); cx.fillStyle = bg; cx.fillRect(0, 0, SW, SH);
  cx.save(); cx.globalCompositeOperation = 'lighter'; cx.translate(SW / 2, 560); for (let i = 0; i < 14; i++) { cx.save(); cx.rotate(i / 14 * TAU + t * .08); const g = cx.createLinearGradient(0, 0, 700, 0); g.addColorStop(0, 'rgba(255,90,40,.07)'); g.addColorStop(1, 'rgba(255,90,40,0)'); cx.fillStyle = g; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(700, -34); cx.lineTo(700, 34); cx.fill(); cx.restore(); } cx.restore();
  hexSigil(cx, SW / 2, 560, 380, t * .15, RED, .12, t); hexSigil(cx, SW / 2, 560, 300, -t * .2, ORANGE, .08, t);
  const sc = u < 0 ? 0 : 1.5 - .5 * EASE.back(clamp(u / .7)) + .02 * Math.sin(t * 1.5), al = clamp(u * 6), lw = 700, lh = lw * 756 / 1344, shake = u > 0 && u < .5 ? (1 - u / .5) * 12 : 0;
  cx.save(); cx.translate(SW / 2 + Math.sin(t * 90) * shake, 560 + Math.cos(t * 70) * shake); cx.scale(sc, sc); cx.globalAlpha = al; glow(cx, 0, 0, 420, [255, 90, 50], .12); cx.drawImage(LOGO, -lw / 2, -lh / 2, lw, lh);
  const T = logoScene.tmp || (logoScene.tmp = document.createElement('canvas')); T.width = 700; T.height = 394; const tx = T.getContext('2d'); tx.clearRect(0, 0, 700, 394); tx.drawImage(LOGO, 0, 0, 700, 394);
  tx.globalCompositeOperation = 'source-atop'; const sx = lerp(-200, 900, clamp((u - .9) / 1.0)); const sg = tx.createLinearGradient(sx - 90, 0, sx + 90, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(.5, 'rgba(255,240,210,.95)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); tx.fillStyle = sg; tx.fillRect(0, 0, 700, 394);
  cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = al * (u > .9 && u < 2 ? 1 : 0); cx.drawImage(T, -lw / 2, -lh / 2, lw, lh); cx.restore();
  particles(cx, { t0: 6.0, rate: 70, life: 3, seed: 9, size: [1.5, 4], pos: (i, b, r) => [SW / 2 + (r() - .5) * 560, 560 + (r() - .5) * 200], vel: r => [(r() - .5) * 120, -50 - r() * 160], g: -10, col: () => [255, 150, 60] }, t);
  const ta = clamp((u - 1.7) / .6) * (1 - clamp((t - 10.1) / .4));
  cx.save(); cx.globalAlpha = ta; cx.textAlign = 'center'; cx.fillStyle = '#ffb27a'; cx.font = '900 30px Inter'; cx.letterSpacing = '12px'; cx.fillText('CAPÍTULO 1', SW / 2, 830); cx.fillStyle = '#fff'; cx.font = '900 62px Inter'; cx.letterSpacing = '6px'; cx.shadowColor = '#ff3a20'; cx.shadowBlur = 24; cx.fillText('LA LUZ ROJA', SW / 2, 905); cx.restore();
  cx.fillStyle = `rgba(0,0,0,${1 - al})`; cx.fillRect(0, 0, SW, SH);
  cx.fillStyle = `rgba(255,255,255,${K([[6.0, .9], [6.35, 0, 'out']], t)})`; cx.fillRect(0, 0, SW, SH);
}
// ---------- final: elige ----------

// ---- estilos de tarjetas (A: losa 3D extruida, B: hexágonos 3D, C: cristal) ----
function extrude(pathFn, x, y, depth, topFill, sideFill) { for (let d = depth; d > 0; d--) { cx.save(); cx.translate(0, d); pathFn(x, y); cx.fillStyle = sideFill; cx.fill(); cx.restore(); } pathFn(x, y); cx.fillStyle = topFill; cx.fill(); }
function card3dSlab(c, i, ap, hl) {
  const w = 470, h = 84, x = lerp(SW + 40, (SW - w) / 2, ap), y = 1000 + i * 102, dep = 10, rr = 20;
  const P = (px, py) => { cx.beginPath(); cx.roundRect(px, py, w, h, rr); };
  cx.shadowColor = 'rgba(0,0,0,.7)'; cx.shadowBlur = 22; cx.shadowOffsetY = 14; P(x, y + dep); cx.fillStyle = '#000'; cx.fill(); cx.shadowColor = 'transparent'; cx.shadowOffsetY = 0;
  const tf = cx.createLinearGradient(0, y, 0, y + h); tf.addColorStop(0, `rgb(${70 + hl * 90},${34 + hl * 20},${52})`); tf.addColorStop(1, `rgb(${34 + hl * 40},14,${28})`);
  extrude(P, x, y, dep, tf, `rgb(${52 + hl * 30},14,18)`);
  P(x, y); cx.strokeStyle = `rgba(255,${150 + hl * 80},110,${.5 + hl * .5})`; cx.lineWidth = 2; cx.stroke();
  const gl = cx.createLinearGradient(0, y, 0, y + h * .5); gl.addColorStop(0, 'rgba(255,255,255,.22)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); cx.beginPath(); cx.roundRect(x + 3, y + 3, w - 6, h * .5, rr - 3); cx.fillStyle = gl; cx.fill();
  hexPath(cx, x + 52, y + h / 2, 29, Math.PI / 6); const hf = cx.createLinearGradient(0, y + 14, 0, y + h - 14); hf.addColorStop(0, '#ffb070'); hf.addColorStop(1, '#ff4a24'); cx.fillStyle = hf; cx.shadowColor = '#ff4a20'; cx.shadowBlur = 8 + hl * 16; cx.fill(); cx.shadowBlur = 0;
  cx.fillStyle = '#2a0608'; cx.font = '900 32px Inter'; cx.textAlign = 'center'; cx.fillText(c[0], x + 52, y + h / 2 + 11);
  cx.textAlign = 'left'; cx.fillStyle = '#fff'; cx.font = '900 29px Inter'; cx.fillText(c[1], x + 100, y + 38); cx.fillStyle = '#ffb899'; cx.font = '700 19px Inter'; cx.fillText(c[2], x + 101, y + 65);
}
function cardHex(c, i, ap, hl) {
  const R = 78, cxp = SW / 2 + (i ? 1 : -1) * 170, cyp = lerp(1400, 1090, ap), dep = 14;
  const P = (px, py) => hexPath(cx, px, py, R, Math.PI / 6);
  cx.shadowColor = 'rgba(0,0,0,.7)'; cx.shadowBlur = 24; cx.shadowOffsetY = 16; P(cxp, cyp + dep); cx.fillStyle = '#000'; cx.fill(); cx.shadowColor = 'transparent'; cx.shadowOffsetY = 0;
  const tf = cx.createLinearGradient(cxp - R, cyp - R, cxp + R, cyp + R); tf.addColorStop(0, `rgb(${255},${150 + hl * 60},80)`); tf.addColorStop(1, `rgb(${200 + hl * 40},50,30)`);
  extrude(P, cxp, cyp, dep, tf, '#7a1a10');
  P(cxp, cyp); cx.strokeStyle = 'rgba(255,230,200,.85)'; cx.lineWidth = 2.5; cx.shadowColor = '#ff6030'; cx.shadowBlur = 6 + hl * 22; cx.stroke(); cx.shadowBlur = 0;
  cx.fillStyle = '#2a0608'; cx.textAlign = 'center'; cx.font = '900 66px Inter'; cx.fillText(c[0], cxp, cyp + 23);
  cx.fillStyle = '#fff'; cx.font = '900 25px Inter'; cx.shadowColor = '#000'; cx.shadowBlur = 8; cx.fillText(c[1], cxp, cyp + R + dep + 38); cx.shadowBlur = 0; cx.fillStyle = '#ffb899'; cx.font = '700 18px Inter'; cx.fillText(c[2], cxp, cyp + R + dep + 64);
}
function cardGlass(c, i, ap, hl) {
  const w = 300, h = 150, x = SW / 2 + (i ? 14 : -w - 14), y = lerp(1400, 1040, ap), rr = 26, dep = 6;
  const P = (px, py) => { cx.beginPath(); cx.roundRect(px, py, w, h, rr); };
  cx.shadowColor = 'rgba(0,0,0,.6)'; cx.shadowBlur = 24; cx.shadowOffsetY = 12; P(x, y); cx.fillStyle = 'rgba(0,0,0,.5)'; cx.fill(); cx.shadowColor = 'transparent'; cx.shadowOffsetY = 0;
  const g = cx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, `rgba(255,255,255,${.22 + hl * .1})`); g.addColorStop(1, `rgba(255,120,80,${.1 + hl * .15})`); P(x, y); cx.fillStyle = g; cx.fill();
  const bd = cx.createLinearGradient(x, y, x, y + h); bd.addColorStop(0, `rgba(255,255,255,${.7 + hl * .3})`); bd.addColorStop(1, `rgba(255,110,70,${.5 + hl * .5})`); cx.strokeStyle = bd; cx.lineWidth = 2; cx.stroke();
  cx.fillStyle = 'rgba(255,255,255,.12)'; cx.beginPath(); cx.roundRect(x + 4, y + 4, w - 8, h * .38, rr - 4); cx.fill();
  hexPath(cx, x + w / 2, y + 42, 26, Math.PI / 6); const hf = cx.createLinearGradient(0, y + 16, 0, y + 68); hf.addColorStop(0, '#ffb070'); hf.addColorStop(1, '#ff4a24'); cx.fillStyle = hf; cx.shadowColor = '#ff4a20'; cx.shadowBlur = 8 + hl * 18; cx.fill(); cx.shadowBlur = 0;
  cx.fillStyle = '#2a0608'; cx.textAlign = 'center'; cx.font = '900 30px Inter'; cx.fillText(c[0], x + w / 2, y + 53);
  cx.fillStyle = '#fff'; cx.font = '900 24px Inter'; cx.fillText(c[1], x + w / 2, y + 108); cx.fillStyle = '#ffc2a8'; cx.font = '700 16px Inter'; cx.fillText(c[2], x + w / 2, y + 133);
}
function endOverlay(t) {
  const t0 = TL.voice.n03; if (t < t0 - .2) return;
  const a = clamp((t - t0 + .2) / .8);
  const g = cx.createLinearGradient(0, 0, 0, SH); g.addColorStop(0, `rgba(0,0,0,${.78 * a})`); g.addColorStop(.35, `rgba(0,0,0,${.15 * a})`); g.addColorStop(.62, `rgba(0,0,0,${.2 * a})`); g.addColorStop(1, `rgba(0,0,0,${.86 * a})`); cx.fillStyle = g; cx.fillRect(0, 0, SW, SH);
  const u = t - t0, pop = EASE.back(clamp(u / .5));
  // título compacto bajo el logo
  cx.save(); cx.translate(SW / 2, 292); cx.scale(.8 + .2 * pop, .8 + .2 * pop); cx.globalAlpha = clamp(u * 4); cx.textAlign = 'center'; cx.font = '900 58px Inter'; cx.lineJoin = 'round';
  const tg = cx.createLinearGradient(0, -50, 0, 70); tg.addColorStop(0, '#fff'); tg.addColorStop(.55, '#ffd9b0'); tg.addColorStop(1, '#ff7a3a'); cx.shadowColor = '#ff3a20'; cx.shadowBlur = 22; cx.strokeStyle = '#2a0508'; cx.lineWidth = 10; cx.strokeText('¿QUÉ HARÁ', 0, 0); cx.strokeText('HENSEL?', 0, 62); cx.fillStyle = tg; cx.fillText('¿QUÉ HARÁ', 0, 0); cx.fillText('HENSEL?', 0, 62); cx.restore();
  const CARDS = [['1', 'SEGUIR LA LUZ', 'Descubrir qué cayó', 1.7, 4.1], ['2', 'IR A OTRO LUGAR', 'Alejarse del bosque', 4.6, 7.0]];
  const CS = window.CARD_STYLE || 'A';
  CARDS.forEach((c, i) => {
    const tc = TL.cards[i], ap = EASE.back(clamp((t - tc) / .55)); if (ap <= 0) return;
    const act = u >= c[3] && u < c[4] ? 1 : 0, fin = t > TL.cta ? .5 + .5 * Math.sin(t * 5 + i * 2) : 0, hl = Math.max(act, fin * .6);
    cx.save(); cx.globalAlpha = clamp((t - tc) * 5);
    if (CS === 'A') card3dSlab(c, i, ap, hl); else if (CS === 'B') cardHex(c, i, ap, hl); else cardGlass(c, i, ap, hl);
    cx.restore();
  });
  const ca = clamp((t - TL.cta) / .5), bar = clamp((t - TL.cta) / 6.5);
  cx.save(); cx.globalAlpha = ca; cx.textAlign = 'center'; cx.fillStyle = '#fff'; cx.font = '900 30px Inter'; cx.shadowColor = '#000'; cx.shadowBlur = 10; cx.fillText(u > 10.7 ? 'SÍGUEME · COMPARTE · COMENTA' : 'COMENTA 1 o 2', SW / 2, 1240); cx.restore();
  cx.fillStyle = 'rgba(255,255,255,.15)'; cx.fillRect(SW / 2 - 200, 1258, 400, 5); cx.fillStyle = '#ff5a2a'; cx.fillRect(SW / 2 - 200, 1258, 400 * bar * ca, 5);
}
// ---------- subtítulos y marca ----------
function captions(t) {
  for (const l of MAN.lines) {
    const st = TL.voice[l.id], d = VM[l.id].dur; if (t < st || t > st + d + .15 || l.id === 'n03' || l.id === 'pm1' && false) continue;
    const txt = l.t.replace(/\[[^\]]*\]\s*/g, '').trim(), words = txt.split(/\s+/), prog = clamp((t - st) / d), idx = Math.min(words.length - 1, Math.floor(prog * words.length));
    const key = l.id[0], [nm0, col] = CAP_WHO[key] || CAP_WHO.n; const nm = nm0;
    if (l.id === 'pm1' || l.id === 'mm1') { cx.save(); cx.font = 'italic 700 28px Inter'; cx.textAlign = 'center'; cx.fillStyle = 'rgba(255,255,255,.72)'; cx.shadowColor = '#000'; cx.shadowBlur = 8; cx.globalAlpha = clamp((t - st) * 8) * clamp((st + d - t) * 8); cx.fillText('(' + nm0 + ', desde otra habitación)', SW / 2, 330); cx.font = 'italic 800 34px Inter'; cx.fillText('«' + txt + '»', SW / 2, 376); cx.restore(); continue; }
    cx.save(); cx.font = '900 46px Inter'; cx.textAlign = 'center'; cx.lineJoin = 'round';
    const lines = []; let cur = [];
    words.forEach((w, i) => { const test = [...cur, [w, i]].map(a => a[0]).join(' '); if (cx.measureText(test).width > 620 && cur.length) { lines.push(cur); cur = [[w, i]]; } else cur.push([w, i]); }); lines.push(cur);
    const y0 = 1010 - (lines.length - 1) * 30, fa = clamp((t - st) * 10) * clamp((st + d + .15 - t) * 10);
    cx.globalAlpha = fa; cx.fillStyle = col; cx.font = '900 24px Inter'; cx.letterSpacing = '5px'; cx.shadowColor = '#000'; cx.shadowBlur = 8; cx.fillText(nm, SW / 2, y0 - 52); cx.letterSpacing = '0px'; cx.font = '900 46px Inter';
    lines.forEach((ln, li) => { const full = ln.map(a => a[0]).join(' '), wTot = cx.measureText(full).width; let x = SW / 2 - wTot / 2; const y = y0 + li * 60; cx.textAlign = 'left'; ln.forEach(([w, i]) => { const ww = cx.measureText(w + ' ').width; cx.strokeStyle = '#000'; cx.lineWidth = 11; cx.strokeText(w, x, y); cx.fillStyle = i === idx ? '#ffd84a' : '#fff'; cx.fillText(w, x, y); x += ww; }); });
    cx.restore();
  }
}
function badge(t) {
  if (t < 18.8) return; const a = clamp((t - 18.8) / .6);
  cx.save(); cx.globalAlpha = .85 * a; const w = 170, h = w * 756 / 1344; cx.drawImage(LOGO, SW / 2 - w / 2, 64, w, h); cx.font = '900 18px Inter'; cx.textAlign = 'center'; cx.letterSpacing = '6px'; cx.fillStyle = '#fff'; cx.shadowColor = '#000'; cx.shadowBlur = 8; cx.fillText('PARTE 1', SW / 2, 64 + h + 26); cx.restore();
}
// escalas de color por escena
const GRADES = [[13.9, [255, 170, 120], .1], [18.4, [255, 170, 120], .14], [40.4, [255, 190, 130], .1], [57.8, [255, 170, 110], .12], [68.8, [90, 110, 255], .16], [94.6, [70, 100, 255], .18]];
function renderFrame(fr) {
  const t = fr / FPS;
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over'; cx.fillStyle = '#000'; cx.fillRect(0, 0, SW, SH);
  let pp = { frame: fr, bloom: .34, streak: .3, tint: [255, 150, 110], tintA: .1 }; let desat = 0;
  if (t < 13.8) { sceneCold(t); pp.tint = [255, 160, 110]; }
  else if (t < 18.4) { logoScene(t - 7.8); pp.tint = [255, 120, 80]; pp.tintA = .05; }
  else if (t < 40.4) { sceneSchoolShot(t); pp.tint = [255, 160, 130]; pp.tintA = .08; pp.bloom = .26; }
  else if (t < 57.8) { sceneHome(t); pp.tint = [255, 180, 130]; pp.tintA = .05; pp.bloom = .24; }
  else if (t < 68.8) { sceneBed2(t); pp.tint = [255, 170, 110]; pp.tintA = .08; pp.bloom = .3; }
  else if (t < 94.6) { sceneNight(t); pp.tint = [90, 110, 255]; pp.tintA = .16; if (t > 77.0 && t < 81.5) desat = clamp(1 - (t - 77.0) / 4.5) * .8; }
  else { sceneBackyardShot(t); pp.tint = [70, 100, 255]; pp.tintA = .16; pp.bloom = .42; }
  pp.aberr = Math.max(0, shakeAt(t) * .2);
  // golpe: destello breve, negro y silencio visual
  if (t >= 76.85 && t < 76.95) { cx.fillStyle = '#000'; cx.fillRect(0, 0, SW, SH); }
  postprocess(cx, pp);
  if (desat > 0) { cx.save(); cx.globalCompositeOperation = 'saturation'; cx.fillStyle = `rgba(128,128,128,${desat})`; cx.fillRect(0, 0, SW, SH); cx.restore(); cx.fillStyle = `rgba(0,0,10,${desat * .35})`; cx.fillRect(0, 0, SW, SH); }
  // meteoro: destello blanco rojizo
  const fl = K([[103.1, 0], [103.2, .7, 'out'], [103.9, 0]], t); if (fl > .01) { cx.fillStyle = `rgba(255,170,140,${fl})`; cx.fillRect(0, 0, SW, SH); }
  endOverlay(t);
  // fundidos a negro entre escenas
  const cuts = [13.8, 18.4, 40.4, 57.8, 68.8, 94.6]; let d = 0; for (const c of cuts) d = Math.max(d, 1 - Math.min(1, Math.abs(t - c) / .22));
  d = Math.max(d, K([[0, 1], [.5, 0]], t), K([[133.9, 0], [135, 1]], t));
  if (d > 0) { cx.fillStyle = `rgba(0,0,0,${d})`; cx.fillRect(0, 0, SW, SH); }
  badge(t); captions(t);
}
(async () => {
  window.CARD_STYLE = new URLSearchParams(location.search).get('cs') || 'A';
  cv = document.getElementById('c'); cx = cv.getContext('2d');
  const j = u => fetch(u).then(r => r.json());
  TL = await j('/episodes/ep01/timeline.json'); VM = await j('/build/audio/ep01/voice_meta.json'); MAN = await j('/episodes/ep01/audio_manifest.json');
  LOGO = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = '/assets/logo.png'; });
  await document.fonts.load('900 40px Inter'); await document.fonts.load('700 40px Inter');
  ppInit(SW, SH); window.READY = true;
})();

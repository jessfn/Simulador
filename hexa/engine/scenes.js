// Escenarios: calle nocturna con paralaje, callejón del hexágono, tarjeta final.
const W = 1280, H = 720, GROUND = 604;

function skyGrad(ctx, top, mid, bot) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(.55, mid); g.addColorStop(.8, bot); ctx.fillStyle = g; ctx.fillRect(-W, -H, W * 3, H * 3);
}
function stars(ctx, t, camX, par = .02) {
  const r = rng(11); ctx.save();
  for (let i = 0; i < 160; i++) { const x = r() * W * 1.6 - camX * par, y = r() * 330, s = r() * 1.6 + .3, tw = .6 + .4 * Math.sin(t * (1 + r() * 3) + i); ctx.fillStyle = `rgba(210,225,255,${tw * (.5 + r() * .5)})`; ctx.fillRect(((x % (W * 1.6)) + W * 1.6) % (W * 1.6) - W * .3, y, s, s); }
  ctx.restore();
}
function moon(ctx, x, y, r) {
  glow(ctx, x, y, r * 4.5, [120, 150, 255], .35);
  const g = ctx.createRadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r); g.addColorStop(0, '#fbfaff'); g.addColorStop(1, '#a9b6e4');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(120,130,180,.28)'; for (const [dx, dy, rr] of [[-.3, .1, .22], [.25, -.2, .15], [.2, .35, .12], [-.1, -.4, .1]]) { ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, rr * r, 0, TAU); ctx.fill(); }
}
// Capa de edificios infinita por celdas
function skyline(ctx, o) {
  const { camX, par, base, seed, col, colTop, wMin, wMax, hMin, hMax, win, t, blackout = 0, winCol, ant } = o;
  const off = camX * (1 - par), x0 = camX - W * .8, x1 = camX + W * .8;
  const cell = 260; let i0 = Math.floor((x0 - off) / cell) - 1, i1 = Math.floor((x1 - off) / cell) + 1;
  for (let i = i0; i <= i1; i++) {
    const r = rng(seed + i * 31), n = 1 + Math.floor(r() * 2);
    for (let k = 0; k < n; k++) {
      const w = lerp(wMin, wMax, r()), h = lerp(hMin, hMax, r()), x = i * cell + k * (cell / n) + off + r() * 20;
      const g = ctx.createLinearGradient(0, base - h, 0, base); g.addColorStop(0, colTop); g.addColorStop(1, col);
      ctx.fillStyle = g; ctx.fillRect(x, base - h, w, h + 4);
      ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.fillRect(x, base - h, 3, h);
      if (ant && r() > .55) { ctx.fillStyle = col; ctx.fillRect(x + w * .5, base - h - 40, 3, 40); const on = Math.sin(t * 2.5 + i) > .3; if (on) glow(ctx, x + w * .5 + 1.5, base - h - 40, 14, [255, 40, 40], .9); }
      // ventanas
      const cw = 9, ch = 12, gx = 7, gy = 11, cols = Math.floor((w - 8) / (cw + gx)), rows = Math.floor((h - 18) / (ch + gy));
      for (let yy = 0; yy < rows; yy++) for (let xx = 0; xx < cols; xx++) {
        const hr = hash(seed * 999 + i * 131 + k * 17 + yy * 7 + xx * 3);
        if (hr > win) continue;
        const dead = hash(seed + i * 7 + yy * 3 + xx) < blackout;
        const fl = .75 + .25 * Math.sin(t * 3 + hr * 50);
        const c = winCol[Math.floor(hr * 97) % winCol.length];
        ctx.fillStyle = dead ? 'rgba(10,12,30,.9)' : rgba(c, .85 * fl);
        ctx.fillRect(x + 6 + xx * (cw + gx), base - h + 12 + yy * (ch + gy), cw, ch);
      }
    }
  }
}
function lampPost(ctx, x, t, on, seed) {
  const fl = on * (.88 + .12 * noise(t * 9 + seed * 5)) * (hash(Math.floor(t * 14) + seed) < .04 * on ? .2 : 1);
  // pool de luz en suelo y cono
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const cone = ctx.createLinearGradient(0, GROUND - 330, 0, GROUND); cone.addColorStop(0, rgba([255, 214, 140], .22 * fl)); cone.addColorStop(1, rgba([255, 200, 120], .04 * fl));
  ctx.fillStyle = cone; ctx.beginPath(); ctx.moveTo(x + 10, GROUND - 322); ctx.lineTo(x + 130, GROUND + 28); ctx.lineTo(x - 110, GROUND + 28); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.translate(x + 10, GROUND + 16); ctx.scale(1, .18); const pg = ctx.createRadialGradient(0, 0, 0, 0, 0, 190); pg.addColorStop(0, rgba([255, 205, 130], .5 * fl)); pg.addColorStop(1, rgba([255, 205, 130], 0)); ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(0, 0, 190, 0, TAU); ctx.fill(); ctx.restore();
  ctx.restore();
  // poste
  ctx.fillStyle = '#0a0a18'; ctx.fillRect(x - 4, GROUND - 330, 8, 340); ctx.fillRect(x - 4, GROUND - 336, 40, 7); ctx.beginPath(); ctx.ellipse(x + 34, GROUND - 330, 18, 7, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = `rgba(255,${200 + 40 * fl | 0},140,${.3 + .7 * fl})`; ctx.beginPath(); ctx.ellipse(x + 34, GROUND - 326, 14, 4, 0, 0, TAU); ctx.fill();
  glow(ctx, x + 34, GROUND - 324, 80, [255, 190, 110], .8 * fl);
}
function shopfronts(ctx, camX, t, blackout) {
  const par = .6, off = camX * (1 - par), cell = 300, i0 = Math.floor((camX - W - off) / cell), i1 = Math.floor((camX + W - off) / cell);
  for (let i = i0; i <= i1; i++) {
    const r = rng(500 + i * 13), x = i * cell + off, h = 150 + r() * 110, tone = [24 + r() * 14, 22 + r() * 12, 52 + r() * 24];
    const g = ctx.createLinearGradient(0, GROUND - h - 30, 0, GROUND); g.addColorStop(0, rgba(mix(tone, [8, 8, 22], .3), 1)); g.addColorStop(1, rgba(mix(tone, [8, 8, 22], .7), 1));
    ctx.fillStyle = g; ctx.fillRect(x, GROUND - h - 30, cell - 6, h + 40);
    ctx.fillStyle = 'rgba(255,255,255,.04)'; ctx.fillRect(x, GROUND - h - 30, cell - 6, 5);
    // vitrina
    const lit = hash(i * 17 + 3) > .35 + blackout * .6;
    const wc = [[255, 190, 120], [120, 230, 220], [255, 120, 180]][i & 3 % 3 && Math.abs(i) % 3];
    ctx.fillStyle = lit ? rgba(wc, .22 + .08 * Math.sin(t * 5 + i)) : 'rgba(5,6,16,.85)'; ctx.fillRect(x + 22, GROUND - 120, cell - 70, 104);
    if (lit) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(wc, .1); ctx.fillRect(x + 22, GROUND - 120, cell - 70, 104); glow(ctx, x + cell / 2, GROUND - 70, 120, wc, .16); ctx.restore(); }
    // letrero neón
    const sg = Math.floor(hash(i * 5 + 9) * 3), nc = [[255, 70, 170], [70, 240, 220], [255, 170, 60]][sg];
    const nlit = hash(i * 3 + 1) > .3 + blackout * .7, fl = .7 + .3 * Math.sin(t * (6 + sg) + i) + (hash(Math.floor(t * 10) + i) < .06 ? -.6 : 0);
    if (nlit) { ctx.save(); ctx.strokeStyle = rgba(nc, clamp(fl)); ctx.lineWidth = 4; ctx.shadowColor = rgba(nc, 1); ctx.shadowBlur = 18; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + 40, GROUND - 150); ctx.lineTo(x + 100 + sg * 30, GROUND - 150); ctx.moveTo(x + 40, GROUND - 140); ctx.lineTo(x + 78, GROUND - 140); ctx.stroke(); ctx.restore(); }
    ctx.fillStyle = 'rgba(4,4,14,.9)'; ctx.fillRect(x + 26, GROUND - 120, 6, 104);
  }
}
function wetGround(ctx, camX, t, lamps, blackout) {
  // acera y calle
  const sw = ctx.createLinearGradient(0, GROUND - 12, 0, H); sw.addColorStop(0, '#2a2a46'); sw.addColorStop(.18, '#191a31'); sw.addColorStop(1, '#07070f');
  ctx.fillStyle = sw; ctx.fillRect(camX - W, GROUND - 8, W * 2, H); ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fillRect(camX - W, GROUND - 8, W * 2, 3);
  // líneas de acera
  ctx.fillStyle = 'rgba(0,0,0,.35)'; for (let x = Math.floor((camX - W) / 120) * 120; x < camX + W; x += 120) ctx.fillRect(x, GROUND - 4, 3, 26);
  // reflejos de lámparas (charcos largos)
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const l of lamps) { const fl = l.on, g = ctx.createLinearGradient(0, GROUND + 22, 0, H); g.addColorStop(0, rgba([255, 200, 120], .26 * fl)); g.addColorStop(1, rgba([255, 200, 120], 0)); ctx.fillStyle = g; ctx.fillRect(l.x + 20, GROUND + 22, 30 + 6 * Math.sin(t * 2 + l.x), H - GROUND); }
  ctx.restore();
  // marcas viales
  ctx.fillStyle = 'rgba(210,205,170,.35)'; for (let x = Math.floor((camX - W) / 160) * 160; x < camX + W; x += 160) ctx.fillRect(x, GROUND + 100, 80, 5);
}
function fog(ctx, camX, t, col, a, y, hgt, speed = 12, par = .9) {
  ctx.save(); const off = (t * speed + camX * (1 - par)); const g = ctx.createLinearGradient(0, y - hgt, 0, y + hgt); g.addColorStop(0, rgba(col, 0)); g.addColorStop(.5, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g;
  for (let i = -3; i < 6; i++) { const x = camX - W + i * 360 + (off % 360); ctx.beginPath(); ctx.ellipse(x, y, 300, hgt, 0, 0, TAU); ctx.fill(); }
  ctx.restore();
}

// ---------- ESCENA: calle ----------
function sceneStreet(ctx, o) { // o: {t, camX, blackout, lampsOn}
  const { t, camX, blackout } = o;
  skyGrad(ctx, '#050818', '#171a45', '#3a2c63');
  stars(ctx, t, camX); moon(ctx, 900 + camX * .97 - camX * .0, 150, 56);
  // nubes
  ctx.save(); for (let i = 0; i < 5; i++) { const x = camX * .9 + ((i * 400 + t * 6) % 1800) - 500, y = 120 + (i * 53) % 160; const g = ctx.createRadialGradient(x, y, 0, x, y, 260); g.addColorStop(0, 'rgba(60,58,120,.28)'); g.addColorStop(1, 'rgba(60,58,120,0)'); ctx.fillStyle = g; ctx.save(); ctx.translate(x, y); ctx.scale(1, .22); ctx.translate(-x, -y); ctx.beginPath(); ctx.arc(x, y, 260, 0, TAU); ctx.fill(); ctx.restore(); } ctx.restore();
  const hor = ctx.createLinearGradient(0, 330, 0, 520); hor.addColorStop(0, 'rgba(255,120,90,0)'); hor.addColorStop(1, 'rgba(255,120,110,.22)'); ctx.fillStyle = hor; ctx.fillRect(camX - W, 330, W * 2, 200);
  skyline(ctx, { camX, par: .12, base: 470, seed: 3, col: '#11113a', colTop: '#1c1b52', wMin: 60, wMax: 120, hMin: 120, hMax: 300, win: .45, t, blackout, winCol: [[255, 220, 150], [150, 230, 255]] });
  skyline(ctx, { camX, par: .32, base: 520, seed: 9, col: '#0c0c2a', colTop: '#171742', wMin: 90, wMax: 170, hMin: 150, hMax: 360, win: .5, t, blackout, winCol: [[255, 200, 120], [120, 240, 220], [255, 130, 190]], ant: true });
  fog(ctx, camX, t, [90, 80, 170], .18, 500, 70, 8, .5);
  shopfronts(ctx, camX, t, blackout);
  const lamps = []; for (let i = Math.floor((camX - W) / 520); i < (camX + W) / 520; i++) { const dead = blackout > .6 && i % 2 === 0; lamps.push({ x: i * 520 + 130, on: dead ? 0 : 1, seed: i }); }
  wetGround(ctx, camX, t, lamps, blackout);
  for (const l of lamps) lampPost(ctx, l.x, t, l.on, l.seed);
  fog(ctx, camX, t, [110, 100, 190], .13, 590, 60, 18, 1);
  return lamps;
}
function streetForeground(ctx, camX, t) {
  const par = 1.45, off = camX * (1 - par);
  for (let i = Math.floor((camX - W) / 700) - 1; i < (camX + W) / 700 + 1; i++) {
    const x = i * 700 + off + 300 + hash(i) * 200;
    ctx.fillStyle = 'rgba(3,3,12,.92)';
    if (hash(i + 9) > .5) { ctx.beginPath(); ctx.roundRect(x, GROUND + 70, 60, 110, 8); ctx.fill(); ctx.fillRect(x - 6, GROUND + 64, 72, 10); }
    else { ctx.fillRect(x, GROUND - 60, 16, 260); ctx.fillRect(x - 28, GROUND - 60, 72, 9); }
  }
}

// ---------- ESCENA: callejón ----------
function sceneAlley(ctx, o) { // o:{t, glyph(0..1), crack(0..1), neon, burst}
  const { t } = o;
  const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#07091b'); bg.addColorStop(.7, '#15122c'); bg.addColorStop(1, '#0a0716'); ctx.fillStyle = bg; ctx.fillRect(-W, -H, W * 3, H * 3);
  // pared de ladrillo (procedural)
  const bw = 62, bh = 26, r = rng(404);
  ctx.save(); ctx.beginPath(); ctx.rect(-200, 0, W + 400, GROUND - 24); ctx.clip();
  for (let row = 0; row * bh < GROUND + 40; row++) for (let c = -4; c < W / bw + 5; c++) {
    const x = c * bw + (row % 2 ? bw / 2 : 0), y = row * bh, v = r() * 14;
    ctx.fillStyle = `rgb(${34 + v},${24 + v * .6},${50 + v})`; ctx.fillRect(x + 1, y + 1, bw - 2, bh - 2);
  }
  // iluminación de pared: degradados
  const wl = ctx.createLinearGradient(0, 0, 0, GROUND); wl.addColorStop(0, 'rgba(4,5,18,.85)'); wl.addColorStop(.6, 'rgba(10,8,30,.35)'); wl.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = wl; ctx.fillRect(-200, 0, W + 400, GROUND);
  ctx.restore();
  // tuberías y rejillas
  ctx.fillStyle = '#12112a'; ctx.fillRect(250, 0, 16, GROUND - 24); ctx.fillRect(1180, 0, 22, GROUND - 24);
  ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(252, 0, 3, GROUND - 24); ctx.fillRect(1183, 0, 4, GROUND - 24);
  // escalera de incendios
  ctx.strokeStyle = '#0b0a1c'; ctx.lineWidth = 5; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(60, 70 + i * 4); ctx.lineTo(170, 70 + i * 4); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(60, 74); ctx.lineTo(170, 150); ctx.moveTo(170, 74); ctx.lineTo(60, 150); ctx.stroke(); ctx.strokeRect(60, 74, 110, 76);
  // letrero neón parpadeante
  const nf = (.65 + .35 * Math.sin(t * 7)) * (hash(Math.floor(t * 12)) < .08 ? .2 : 1) * (o.neon ?? 1);
  ctx.save(); ctx.strokeStyle = rgba([255, 60, 170], nf); ctx.shadowColor = '#ff3cb0'; ctx.shadowBlur = 24; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(420, 190); ctx.lineTo(420, 250); ctx.moveTo(420, 190); ctx.quadraticCurveTo(452, 190, 452, 208); ctx.quadraticCurveTo(452, 222, 420, 222); ctx.moveTo(420, 222); ctx.quadraticCurveTo(458, 222, 458, 238); ctx.quadraticCurveTo(458, 250, 420, 250);
  ctx.moveTo(490, 250); ctx.lineTo(490, 190); ctx.moveTo(490, 190); ctx.lineTo(530, 190); ctx.moveTo(490, 220); ctx.lineTo(522, 220); ctx.moveTo(490, 250); ctx.lineTo(530, 250); ctx.stroke(); ctx.restore();
  glow(ctx, 470, 220, 260, [255, 60, 170], .22 * nf);
  // contenedor
  ctx.fillStyle = '#1d3a38'; ctx.strokeStyle = '#08121a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(90, GROUND - 130, 210, 130, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#16302f'; ctx.fillRect(90, GROUND - 130, 210, 16); ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fillRect(98, GROUND - 112, 194, 3);
  // cajas
  ctx.fillStyle = '#4a3a2a'; ctx.fillRect(330, GROUND - 56, 60, 56); ctx.fillRect(344, GROUND - 100, 48, 44); ctx.strokeStyle = '#150f0a'; ctx.strokeRect(330, GROUND - 56, 60, 56); ctx.strokeRect(344, GROUND - 100, 48, 44);
  // suelo con charcos
  const gr = ctx.createLinearGradient(0, GROUND - 24, 0, H); gr.addColorStop(0, '#1b1a35'); gr.addColorStop(1, '#07060f'); ctx.fillStyle = gr; ctx.fillRect(-200, GROUND - 24, W + 400, H);
  for (const [px, pw] of [[200, 170], [610, 220], [980, 150]]) { ctx.save(); const pg = ctx.createLinearGradient(0, GROUND + 4, 0, GROUND + 60); pg.addColorStop(0, 'rgba(60,70,150,.5)'); pg.addColorStop(1, 'rgba(10,12,40,.6)'); ctx.fillStyle = pg; ctx.beginPath(); ctx.ellipse(px, GROUND + 38, pw, 24, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba([255, 60, 170], .12 * nf); ctx.beginPath(); ctx.ellipse(px, GROUND + 38, pw * .5, 8, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  // vapor
  particles(ctx, { t0: 0, rate: 8, life: 4, seed: 12, size: [20, 50], shrink: false, alpha: .12, comp: 'source-over', pos: (i, b, r) => [1100 + r() * 30, GROUND - 4], vel: r => [r() * 14 - 4, -26 - r() * 18], col: () => [140, 140, 190] }, t + 2);
  fog(ctx, 0, t, [100, 90, 170], .12, GROUND - 6, 40, 14, 1);
}
// Marca hexagonal en la pared
function wallHex(ctx, o) { // o:{x,y,t,g(0..1 intensidad),crack(0..1),charge(0..1)}
  const { x, y, t } = o, g = o.g, p = .7 + .3 * Math.sin(t * 4.2 + Math.sin(t * 1.3)) + o.charge * .6;
  // grietas en la pared
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = rgba([255, 90, 30], .8 * g * (o.crack || .4)); ctx.lineWidth = 2.5; ctx.shadowColor = '#ff4a1a'; ctx.shadowBlur = 14; ctx.globalCompositeOperation = 'lighter';
  const r = rng(808); for (let i = 0; i < 9; i++) { const a = r() * TAU, L = 70 + r() * 160 * (o.crack || .4); ctx.beginPath(); ctx.moveTo(Math.cos(a) * 60, Math.sin(a) * 60); let px = Math.cos(a) * 60, py = Math.sin(a) * 60; for (let k = 1; k <= 5; k++) { px += Math.cos(a + (r() - .5) * .9) * L / 5; py += Math.sin(a + (r() - .5) * .9) * L / 5; ctx.lineTo(px, py); } ctx.stroke(); }
  ctx.restore();
  glow(ctx, x, y, 230 * (.8 + .4 * p), [255, 70, 30], .55 * g);
  hexSigil(ctx, x, y, 78, t * .35, [255, 110, 50], clamp(g * p), t);
  hexSigil(ctx, x, y, 118, -t * .22 + 1, [255, 60, 30], .55 * g, t * .5);
}
// luz roja de la pared sobre el entorno
function wallLight(ctx, x, y, a) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y, 0, x, y, 520); g.addColorStop(0, rgba([255, 70, 30], .32 * a)); g.addColorStop(1, rgba([255, 70, 30], 0)); ctx.fillStyle = g; ctx.fillRect(x - 520, y - 520, 1040, 1040); ctx.restore();
}

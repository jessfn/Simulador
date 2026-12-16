// Escenarios del capítulo 1 (historia de infancia): cuarto, escuela, sala y patio con bosque.
function floorWood(ctx, y0, base, dark, x0 = -300, x1 = W + 300) {
  const g = ctx.createLinearGradient(0, y0, 0, H + 300); g.addColorStop(0, base); g.addColorStop(1, dark); ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, 1200);
  ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 2; for (let i = 0; i < 12; i++) { const y = y0 + 6 + i * i * 2.2 + i * 6; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); }
  const r = rng(9); ctx.strokeStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 40; i++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * 90; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 2, y + 18 + r() * 20); ctx.stroke(); }
}
function lampGlow(ctx, x, y, r, a, col = [255, 190, 110]) { glow(ctx, x, y, r, col, a); }

// ---------- CUARTO ----------
function sceneBedroom(ctx, o) { // o:{t, lamp(0..1), tvA}
  const { t } = o, lamp = o.lamp ?? 1;
  const wall = ctx.createLinearGradient(0, 0, 0, GROUND); wall.addColorStop(0, '#171d3d'); wall.addColorStop(1, '#2a2f5a'); ctx.fillStyle = wall; ctx.fillRect(-400, -400, W + 800, GROUND + 400);
  // papel tapiz de estrellas
  const r = rng(31); ctx.fillStyle = 'rgba(255,225,160,.16)'; for (let i = 0; i < 90; i++) { const x = -300 + r() * (W + 600), y = -200 + r() * (GROUND + 160), s = 2 + r() * 4; ctx.save(); ctx.translate(x, y); ctx.rotate(r() * 3); ctx.beginPath(); for (let k = 0; k < 5; k++) { const a = k * TAU / 5 - Math.PI / 2; ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s); const b = a + TAU / 10; ctx.lineTo(Math.cos(b) * s * .4, Math.sin(b) * s * .4); } ctx.closePath(); ctx.fill(); ctx.restore(); }
  ctx.fillStyle = '#1b2140'; ctx.fillRect(-400, GROUND - 90, W + 800, 90); ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(-400, GROUND - 92, W + 800, 4);
  floorWood(ctx, GROUND - 6, '#4b3a3a', '#1c1418');
  // ventana con luna
  ctx.save(); ctx.beginPath(); ctx.roundRect(840, 120, 190, 270, 10); ctx.clip();
  const sk = ctx.createLinearGradient(0, 120, 0, 390); sk.addColorStop(0, '#0a1030'); sk.addColorStop(1, '#27346a'); ctx.fillStyle = sk; ctx.fillRect(840, 120, 190, 270);
  for (let i = 0; i < 18; i++) { ctx.fillStyle = `rgba(255,255,255,${.4 + .5 * Math.sin(t * 2 + i)})`; ctx.fillRect(850 + (i * 53) % 170, 130 + (i * 37) % 160, 2, 2); }
  moon(ctx, 960, 200, 34); ctx.restore();
  ctx.strokeStyle = '#10142c'; ctx.lineWidth = 9; ctx.beginPath(); ctx.roundRect(840, 120, 190, 270, 10); ctx.stroke(); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(935, 120); ctx.lineTo(935, 390); ctx.moveTo(840, 255); ctx.lineTo(1030, 255); ctx.stroke();
  ctx.fillStyle = 'rgba(110,60,90,.75)'; ctx.beginPath(); ctx.moveTo(822, 110); ctx.lineTo(880, 110); ctx.quadraticCurveTo(860, 250, 884, 400); ctx.lineTo(822, 400); ctx.fill(); ctx.beginPath(); ctx.moveTo(1048, 110); ctx.lineTo(992, 110); ctx.quadraticCurveTo(1010, 250, 990, 400); ctx.lineTo(1048, 400); ctx.fill();
  // luz de luna al suelo
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(120,150,255,.09)'; ctx.beginPath(); ctx.moveTo(840, 390); ctx.lineTo(1030, 390); ctx.lineTo(1000, GROUND + 70); ctx.lineTo(640, GROUND + 70); ctx.closePath(); ctx.fill(); ctx.restore();
  // póster cohete y estante
  ctx.fillStyle = '#e8d9b0'; ctx.fillRect(300, 190, 90, 120); ctx.fillStyle = '#233a7a'; ctx.fillRect(306, 196, 78, 108); ctx.fillStyle = '#e04a3a'; ctx.beginPath(); ctx.moveTo(345, 210); ctx.quadraticCurveTo(360, 245, 352, 276); ctx.lineTo(338, 276); ctx.quadraticCurveTo(330, 245, 345, 210); ctx.fill(); ctx.fillStyle = '#ffd36b'; ctx.beginPath(); ctx.arc(345, 296, 4, 0, TAU); ctx.fill();
  ctx.fillStyle = '#3a2b2b'; ctx.fillRect(420, 250, 200, 10); ctx.fillStyle = '#c75a4a'; ctx.fillRect(440, 222, 26, 28); ctx.fillStyle = '#4aa3c7'; ctx.fillRect(474, 232, 22, 18); ctx.fillStyle = '#e3c04a'; ctx.beginPath(); ctx.arc(560, 236, 14, 0, TAU); ctx.fill();
  // cama baja
  ctx.fillStyle = '#2b2030'; ctx.beginPath(); ctx.roundRect(60, GROUND - 110, 28, 118, 6); ctx.fill(); ctx.fillRect(70, GROUND - 40, 480, 38);
  ctx.fillStyle = '#d9d2c4'; ctx.beginPath(); ctx.roundRect(88, GROUND - 74, 80, 28, 12); ctx.fill();
  const bl = ctx.createLinearGradient(0, GROUND - 56, 0, GROUND - 6); bl.addColorStop(0, '#35609a'); bl.addColorStop(1, '#223d6e'); ctx.fillStyle = bl; ctx.beginPath(); ctx.roundRect(90, GROUND - 56, 460, 52, 14); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.15)'; for (let i = 0; i < 7; i++) ctx.fillRect(130 + i * 62, GROUND - 52, 14, 44);
  // mesita + lámpara
  ctx.fillStyle = '#3b2a30'; ctx.fillRect(578, GROUND - 74, 66, 74); ctx.fillStyle = '#1a1220'; ctx.fillRect(606, GROUND - 120, 6, 46);
  ctx.fillStyle = `rgba(255,${200 + 30 * lamp | 0},140,${.6 + .4 * lamp})`; ctx.beginPath(); ctx.moveTo(586, GROUND - 118); ctx.lineTo(632, GROUND - 118); ctx.lineTo(646, GROUND - 150); ctx.lineTo(572, GROUND - 150); ctx.closePath(); ctx.fill();
  lampGlow(ctx, 609, GROUND - 130, 340, .38 * lamp); lampGlow(ctx, 609, GROUND - 100, 170, .2 * lamp);
  // cama del perro
  ctx.fillStyle = '#6a3a3a'; ctx.beginPath(); ctx.ellipse(720, GROUND + 14, 84, 20, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#8d5050'; ctx.beginPath(); ctx.ellipse(720, GROUND + 10, 66, 13, 0, 0, TAU); ctx.fill();
  // bloques de juguete
  for (const [x, y, c] of [[1010, GROUND + 6, '#d94a4a'], [1034, GROUND + 6, '#e8c14a'], [1022, GROUND - 16, '#4a8ad9']]) { ctx.fillStyle = c; ctx.fillRect(x, y - 22, 24, 24); ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.strokeRect(x, y - 22, 24, 24); }
  // puerta
  ctx.fillStyle = '#4a3436'; ctx.fillRect(1120, 130, 150, GROUND - 124); ctx.strokeStyle = '#2a1c1e'; ctx.lineWidth = 4; ctx.strokeRect(1136, 150, 118, 180); ctx.strokeRect(1136, 350, 118, 200); ctx.fillStyle = '#e3c04a'; ctx.beginPath(); ctx.arc(1138, 370, 7, 0, TAU); ctx.fill();
  const seam = ctx.createLinearGradient(0, GROUND - 8, 0, GROUND + 14); seam.addColorStop(0, 'rgba(255,200,120,.8)'); seam.addColorStop(1, 'rgba(255,200,120,0)'); ctx.fillStyle = seam; ctx.fillRect(1120, GROUND - 8, 150, 14);
  // viñeta cálida
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; const vg = ctx.createRadialGradient(609, GROUND - 120, 100, 609, GROUND - 120, 720); vg.addColorStop(0, 'rgba(255,255,255,1)'); vg.addColorStop(1, 'rgba(70,70,120,1)'); ctx.fillStyle = vg; ctx.fillRect(-300, -300, W + 600, H + 700); ctx.restore();
}

// ---------- ESCUELA (atardecer) ----------
function sceneSchool(ctx, o) { // o:{t,camX}
  const { t, camX } = o;
  const sk = ctx.createLinearGradient(0, -300, 0, 520); sk.addColorStop(0, '#4a3a78'); sk.addColorStop(.45, '#d9607a'); sk.addColorStop(.8, '#f6a560'); sk.addColorStop(1, '#ffd08a'); ctx.fillStyle = sk; ctx.fillRect(camX - 900, -400, 1800, 1100);
  glow(ctx, camX + 260, 400, 420, [255, 170, 100], .38);
  ctx.fillStyle = '#ffe6b0'; ctx.beginPath(); ctx.arc(camX + 260, 400, 54, 0, TAU); ctx.fill();
  // nubes
  for (let i = 0; i < 6; i++) { const x = camX - 700 + ((i * 330 + t * 5) % 1500), y = 40 + (i * 61) % 200; const g = ctx.createRadialGradient(x, y, 0, x, y, 200); g.addColorStop(0, 'rgba(255,150,150,.4)'); g.addColorStop(1, 'rgba(255,150,150,0)'); ctx.save(); ctx.translate(x, y); ctx.scale(1, .2); ctx.translate(-x, -y); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 200, 0, TAU); ctx.fill(); ctx.restore(); }
  // casas lejanas (paralaje)
  const off = camX * .7; ctx.fillStyle = '#5a3a62'; for (let i = -3; i < 8; i++) { const r = rng(i + 200), x = i * 220 + off + 0, h = 70 + r() * 100; ctx.fillRect(x, 520 - h, 150 + r() * 60, h); ctx.beginPath(); ctx.moveTo(x - 8, 520 - h); ctx.lineTo(x + 80, 520 - h - 40); ctx.lineTo(x + 170, 520 - h); ctx.fill(); }
  // árbol grande
  ctx.fillStyle = '#3a2a2a'; ctx.beginPath(); ctx.moveTo(150, GROUND - 10); ctx.quadraticCurveTo(160, 330, 140, 250); ctx.lineTo(176, 250); ctx.quadraticCurveTo(186, 330, 196, GROUND - 10); ctx.fill();
  for (const [dx, dy, rr, col] of [[160, 190, 90, '#7a4a3a'], [90, 230, 64, '#8a523a'], [230, 220, 70, '#9a5a3a'], [160, 140, 64, '#a8643a']]) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(dx, dy, rr, 0, TAU); ctx.fill(); }
  // edificio de la escuela
  const bx = 300, bw = 1500, by = 230; ctx.fillStyle = '#9a6a52'; ctx.fillRect(bx, by, bw, GROUND - by - 6);
  const wg = ctx.createLinearGradient(bx, 0, bx + bw, 0); wg.addColorStop(0, 'rgba(255,170,120,.0)'); wg.addColorStop(1, 'rgba(255,200,140,.28)'); ctx.fillStyle = wg; ctx.fillRect(bx, by, bw, GROUND - by - 6);
  ctx.fillStyle = '#8a4a4a'; ctx.fillRect(bx - 10, by - 18, bw + 20, 22); ctx.fillStyle = '#6a3a3a'; ctx.fillRect(bx - 10, GROUND - 24, bw + 20, 18);
  for (let i = 0; i < 9; i++) { const x = bx + 60 + i * 160; if (Math.abs(x - 860) < 70) continue; ctx.fillStyle = '#2a2448'; ctx.fillRect(x, by + 60, 90, 120); const g = ctx.createLinearGradient(0, by + 60, 0, by + 180); g.addColorStop(0, 'rgba(255,210,140,.7)'); g.addColorStop(1, 'rgba(255,160,100,.35)'); ctx.fillStyle = g; ctx.fillRect(x + 4, by + 64, 38, 112); ctx.fillRect(x + 48, by + 64, 38, 112); ctx.fillStyle = '#2a2448'; ctx.fillRect(x, by + 120, 90, 4); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x - 8, by + 180, 106, 8); }
  ctx.fillStyle = '#4a2a3a'; ctx.fillRect(795, by + 80, 130, GROUND - by - 86); ctx.fillStyle = '#e9c77a'; ctx.fillRect(803, by + 90, 54, 200); ctx.fillRect(863, by + 90, 54, 200);
  ctx.fillStyle = '#8a4a4a'; ctx.fillRect(770, by + 20, 180, 44); ctx.fillStyle = '#ffe9b0'; ctx.font = '900 24px Inter'; ctx.textAlign = 'center'; ctx.fillText('ESCUELA PRIMARIA', 860, by + 51);
  // reja
  ctx.strokeStyle = 'rgba(30,20,40,.85)'; ctx.lineWidth = 3; for (let x = -400; x < 2200; x += 26) { ctx.beginPath(); ctx.moveTo(x, GROUND - 70); ctx.lineTo(x, GROUND + 4); ctx.stroke(); } ctx.fillRect(-400, GROUND - 72, 2600, 4); ctx.fillRect(-400, GROUND - 4, 2600, 4);
  // suelo
  const gr = ctx.createLinearGradient(0, GROUND + 4, 0, H + 300); gr.addColorStop(0, '#8d7a8c'); gr.addColorStop(.3, '#5a4a62'); gr.addColorStop(1, '#2a2236'); ctx.fillStyle = gr; ctx.fillRect(camX - 900, GROUND + 4, 1800, 900);
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(camX - 900, GROUND + 80); ctx.lineTo(camX + 900, GROUND + 80); ctx.stroke();
  // hojas cayendo
  particles(ctx, { t0: 0, rate: 6, life: 7, seed: 5, size: [3, 6], alpha: .85, comp: 'source-over', shrink: false, pos: (i, b, r) => [camX - 500 + r() * 1000, -40], vel: r => [-20 + r() * 40, 60 + r() * 40], col: (r) => [200 + r() * 40, 100 + r() * 40, 50] }, t + 3);
  // luz del sol por la derecha
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; const sg = ctx.createLinearGradient(camX + 600, 0, camX - 300, 0); sg.addColorStop(0, 'rgba(255,150,80,.09)'); sg.addColorStop(1, 'rgba(255,170,90,0)'); ctx.fillStyle = sg; ctx.fillRect(camX - 900, -300, 1800, 1100); ctx.restore();
}

// ---------- SALA / COCINA ----------
function sceneLiving(ctx, o) { // o:{t, night(0..1), swing(0..1), frame(0..1: cae), lampFlick}
  const { t } = o, nt = o.night ?? 0, sw = o.swing ?? 0;
  const wc = mix([150, 108, 88], [40, 36, 72], nt), wc2 = mix([112, 80, 66], [24, 22, 50], nt);
  const wl = ctx.createLinearGradient(0, 0, 0, GROUND); wl.addColorStop(0, rgba(wc, 1)); wl.addColorStop(1, rgba(wc2, 1)); ctx.fillStyle = wl; ctx.fillRect(-400, -400, W + 800, GROUND + 400);
  ctx.fillStyle = rgba(mix([120, 88, 70], [20, 18, 42], nt), 1); ctx.fillRect(-400, GROUND - 100, W + 800, 100);
  floorWood(ctx, GROUND - 6, rgba(mix([112, 76, 58], [50, 36, 44], nt), 1), '#140e12');
  // ventana
  ctx.fillStyle = rgba(mix([255, 210, 150], [18, 26, 64], nt), 1); ctx.fillRect(110, 140, 170, 210); ctx.strokeStyle = '#2b1e1e'; ctx.lineWidth = 8; ctx.strokeRect(110, 140, 170, 210); ctx.beginPath(); ctx.moveTo(195, 140); ctx.lineTo(195, 350); ctx.moveTo(110, 245); ctx.lineTo(280, 245); ctx.stroke();
  // sofá
  ctx.fillStyle = rgba(mix([120, 58, 64], [52, 28, 40], nt), 1); ctx.beginPath(); ctx.roundRect(60, GROUND - 150, 330, 150, 22); ctx.fill(); ctx.fillStyle = rgba(mix([150, 76, 82], [66, 36, 50], nt), 1); ctx.beginPath(); ctx.roundRect(80, GROUND - 100, 290, 90, 16); ctx.fill(); ctx.fillStyle = rgba(mix([226, 170, 74], [90, 70, 50], nt), 1); ctx.beginPath(); ctx.roundRect(98, GROUND - 130, 52, 46, 10); ctx.fill();
  // cuadros familiares
  const frame = o.frame ?? 0; ctx.save();
  for (const [x, y, w, h] of [[500, 180, 96, 120], [630, 160, 80, 100]]) { const fx = x, fy = y + (x === 500 ? frame * (GROUND - y - 90) : 0), rot = x === 500 ? frame * 1.2 : 0; ctx.save(); ctx.translate(fx + w / 2, fy + h / 2); ctx.rotate(rot); ctx.fillStyle = '#2a1c18'; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.fillStyle = rgba(mix([240, 220, 190], [110, 100, 110], nt), 1); ctx.fillRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12); ctx.fillStyle = 'rgba(60,40,40,.5)'; ctx.beginPath(); ctx.arc(-14, -14, 10, 0, TAU); ctx.arc(14, -12, 10, 0, TAU); ctx.arc(0, 12, 8, 0, TAU); ctx.fill(); if (frame > .95) { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-30, -40); ctx.lineTo(10, 10); ctx.lineTo(30, 40); ctx.moveTo(10, 10); ctx.lineTo(34, -20); ctx.stroke(); } ctx.restore(); }
  ctx.restore();
  // mesa centro
  ctx.fillStyle = '#3d2a24'; ctx.fillRect(440, GROUND - 54, 190, 14); ctx.fillRect(452, GROUND - 40, 10, 40); ctx.fillRect(608, GROUND - 40, 10, 40); ctx.fillStyle = '#c4584a'; ctx.beginPath(); ctx.arc(520, GROUND - 62, 9, 0, TAU); ctx.fill();
  // cocina (derecha)
  ctx.fillStyle = rgba(mix([210, 190, 150], [50, 46, 70], nt), 1); ctx.fillRect(730, 0, 560, GROUND - 4); ctx.fillStyle = rgba(mix([240, 235, 220], [70, 68, 92], nt), 1); ctx.fillRect(740, GROUND - 130, 280, 126); ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(740, GROUND - 134, 280, 6);
  ctx.fillStyle = rgba(mix([150, 110, 80], [36, 30, 40], nt), 1); ctx.fillRect(750, 200, 90, 110); ctx.fillRect(850, 200, 90, 110);
  // puerta trasera con vidrio
  ctx.fillStyle = '#3a2822'; ctx.fillRect(1080, 150, 150, GROUND - 146); const bg2 = ctx.createLinearGradient(0, 170, 0, 400); bg2.addColorStop(0, rgba(mix([200, 220, 255], [10, 14, 46], nt), 1)); bg2.addColorStop(1, rgba(mix([160, 190, 230], [24, 30, 70], nt), 1)); ctx.fillStyle = bg2; ctx.fillRect(1098, 170, 114, 230); ctx.fillStyle = '#e3c04a'; ctx.beginPath(); ctx.arc(1096, 470, 6, 0, TAU); ctx.fill();
  // lámpara colgante (columpio)
  const ang = Math.sin(t * 4.2) * .12 * sw; ctx.save(); ctx.translate(640, -40); ctx.rotate(ang); ctx.strokeStyle = '#1a1214'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 250); ctx.stroke(); ctx.fillStyle = '#dca658'; ctx.beginPath(); ctx.moveTo(-40, 290); ctx.lineTo(40, 290); ctx.lineTo(22, 250); ctx.lineTo(-22, 250); ctx.closePath(); ctx.fill();
  const lf = (o.lampFlick ? (.75 + .25 * Math.sin(t * 40)) : 1); ctx.restore();
  const lx = 640 + Math.sin(ang) * 290, ly = 285; const la = lerp(.2, .42, nt) * lf; lampGlow(ctx, lx, ly, 520, la, [255, 200, 130]);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; const cone = ctx.createLinearGradient(0, ly, 0, GROUND); cone.addColorStop(0, `rgba(255,200,130,${.16 * la})`); cone.addColorStop(1, 'rgba(255,200,130,0)'); ctx.fillStyle = cone; ctx.beginPath(); ctx.moveTo(lx - 30, ly); ctx.lineTo(lx + 30, ly); ctx.lineTo(lx + 300, GROUND + 20); ctx.lineTo(lx - 300, GROUND + 20); ctx.fill(); ctx.restore();
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; const vg = ctx.createRadialGradient(640, 330, 150, 640, 330, 800); vg.addColorStop(0, 'rgba(255,255,255,1)'); vg.addColorStop(1, rgba(mix([180, 150, 150], [40, 40, 90], nt), 1)); ctx.fillStyle = vg; ctx.fillRect(-400, -400, W + 800, H + 900); ctx.restore();
}

// ---------- PATIO + BOSQUE ----------
function pineLayer(ctx, camX, par, base, seed, col, hMin, hMax, gap, t) {
  const off = camX * (1 - par), x0 = camX - 600, x1 = camX + 600, i0 = Math.floor((x0 - off) / gap) - 1, i1 = Math.floor((x1 - off) / gap) + 1;
  ctx.fillStyle = col;
  for (let i = i0; i <= i1; i++) { const r = rng(seed + i * 17), x = i * gap + off + r() * gap * .6, h = lerp(hMin, hMax, r()), w = h * .3, sway = Math.sin(t * .8 + i) * 2;
    ctx.beginPath(); ctx.moveTo(x - 4, base); ctx.lineTo(x - 4, base - h * .2); for (let k = 0; k < 6; k++) { const yy = base - h * .2 - k * h * .14, ww = w * (1 - k / 6.5); ctx.lineTo(x - ww, yy); ctx.lineTo(x - ww * .45 + sway * k * .3, yy - h * .07); }
    ctx.lineTo(x + sway * 2, base - h); for (let k = 5; k >= 0; k--) { const yy = base - h * .2 - k * h * .14, ww = w * (1 - k / 6.5); ctx.lineTo(x + ww * .45 + sway * k * .3, yy - h * .07); ctx.lineTo(x + ww, yy); } ctx.lineTo(x + 4, base - h * .2); ctx.lineTo(x + 4, base); ctx.closePath(); ctx.fill(); }
}
function sceneBackyard(ctx, o) { // o:{t,camX,red(0..1),meteor(0..1 progress or -1)}
  const { t, camX } = o, RX = 1110, RY = 470, red = o.red ?? 0;
  const sk = ctx.createLinearGradient(0, -300, 0, 560); sk.addColorStop(0, '#02030e'); sk.addColorStop(.5, '#0b1236'); sk.addColorStop(1, '#1c2250'); ctx.fillStyle = sk; ctx.fillRect(camX - 900, -400, 1800, 1100);
  stars(ctx, t, camX, .02); moon(ctx, camX - 130, 40, 50);
  // resplandor rojo en el horizonte
  if (red > 0) { const g = ctx.createRadialGradient(RX, RY, 0, RX, RY, 700); g.addColorStop(0, `rgba(255,50,30,${.65 * red})`); g.addColorStop(.4, `rgba(200,30,40,${.22 * red})`); g.addColorStop(1, 'rgba(120,20,40,0)'); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(RX - 700, RY - 700, 1400, 1400); ctx.restore(); }
  pineLayer(ctx, camX, .25, 520, 11, '#0a1330', 260, 420, 150, t);
  // meteoro
  const m = o.meteor ?? -1;
  if (m >= 0 && m <= 1) { const sx = camX - 520, sy = -120, px = lerp(sx, RX, m), py = lerp(sy, RY, m * m * .6 + m * .4); ctx.save(); ctx.globalCompositeOperation = 'lighter'; const tr = ctx.createLinearGradient(sx, sy, px, py); tr.addColorStop(0, 'rgba(255,120,60,0)'); tr.addColorStop(1, 'rgba(255,170,90,.9)'); ctx.strokeStyle = tr; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(lerp(sx, px, .1), lerp(sy, py, .1)); ctx.lineTo(px, py); ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,240,220,.95)'; ctx.beginPath(); ctx.moveTo(lerp(sx, px, .55), lerp(sy, py, .55)); ctx.lineTo(px, py); ctx.stroke(); ctx.restore(); glow(ctx, px, py, 130, [255, 90, 50], 1); glow(ctx, px, py, 50, [255, 235, 200], 1); }
  pineLayer(ctx, camX, .5, 560, 23, '#07102a', 300, 500, 190, t);
  // luz roja filtrándose entre los pinos (rayos)
  if (red > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 11; i++) { const a = -Math.PI * (.55 + i * .06) + Math.sin(t * .7 + i) * .02, L = 640; const g = ctx.createLinearGradient(RX, RY, RX + Math.cos(a) * L, RY + Math.sin(a) * L); g.addColorStop(0, `rgba(255,70,40,${.22 * red})`); g.addColorStop(1, 'rgba(255,70,40,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(RX, RY); ctx.lineTo(RX + Math.cos(a - .016) * L, RY + Math.sin(a - .016) * L); ctx.lineTo(RX + Math.cos(a + .016) * L, RY + Math.sin(a + .016) * L); ctx.fill(); } ctx.restore(); }
  pineLayer(ctx, camX, .8, 590, 37, '#050a1c', 340, 560, 230, t);
  // el brillo "late"
  if (red > 0) { const pu = .75 + .25 * Math.sin(t * 3.1); glow(ctx, RX, RY, 300 * pu, [255, 60, 40], .9 * red); glow(ctx, RX, RY, 120, [255, 190, 160], .7 * red * pu); particles(ctx, { t0: 0, rate: 24, life: 3, seed: 91, size: [1, 3], alpha: .9 * red, pos: (i, b, r) => [RX + (r() - .5) * 120, RY + (r() - .5) * 40], vel: r => [(r() - .5) * 26, -40 - r() * 80], col: () => [255, 110, 60] }, t + 4); }
  // casa de fondo (izquierda)
  ctx.fillStyle = '#140f22'; ctx.fillRect(-500, 210, 780, GROUND - 200); ctx.fillStyle = '#1d1630'; ctx.beginPath(); ctx.moveTo(-520, 214); ctx.lineTo(-100, 110); ctx.lineTo(300, 214); ctx.fill();
  ctx.fillStyle = 'rgba(255,190,110,.95)'; ctx.fillRect(60, 300, 110, 120); ctx.strokeStyle = '#140f22'; ctx.lineWidth = 6; ctx.strokeRect(60, 300, 110, 120); ctx.beginPath(); ctx.moveTo(115, 300); ctx.lineTo(115, 420); ctx.stroke(); glow(ctx, 115, 360, 260, [255, 170, 90], .4);
  ctx.fillStyle = '#2d2220'; ctx.fillRect(190, 330, 70, GROUND - 330);
  // pasto + cerca
  const gr = ctx.createLinearGradient(0, GROUND - 20, 0, H + 300); gr.addColorStop(0, '#16233a'); gr.addColorStop(.3, '#0c1426'); gr.addColorStop(1, '#05080f'); ctx.fillStyle = gr; ctx.fillRect(camX - 900, GROUND - 24, 1800, 900);
  const rr = rng(3); ctx.strokeStyle = '#223454'; ctx.lineWidth = 2; for (let i = 0; i < 160; i++) { const x = camX - 700 + rr() * 1400, y = GROUND - 20 + rr() * 130; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rr() - .5) * 6, y - 8 - rr() * 8); ctx.stroke(); }
  ctx.fillStyle = '#2a1f26'; for (let x = 300; x < 1500; x += 46) { ctx.fillRect(x, GROUND - 74, 30, 78); } ctx.fillRect(280, GROUND - 56, 1240, 10); ctx.fillRect(280, GROUND - 28, 1240, 8);
  if (red > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(RX, GROUND + 6, 0, RX, GROUND + 6, 520); g.addColorStop(0, `rgba(255,60,40,${.3 * red})`); g.addColorStop(1, 'rgba(255,60,40,0)'); ctx.fillStyle = g; ctx.save(); ctx.translate(RX, GROUND + 6); ctx.scale(1, .3); ctx.translate(-RX, -(GROUND + 6)); ctx.fillRect(RX - 520, GROUND - 514, 1040, 1040); ctx.restore(); ctx.restore(); }
  fog(ctx, camX, t, [70, 90, 150], .13, GROUND - 30, 50, 10, .95);
  // luciérnagas
  particles(ctx, { t0: 0, rate: 3, life: 6, seed: 61, size: [1.5, 2.6], alpha: .8, pos: (i, b, r) => [camX - 500 + r() * 1000, GROUND - 40 - r() * 160], vel: r => [(r() - .5) * 14, (r() - .5) * 12], col: () => [200, 255, 150], shrink: false }, t + 2);
}

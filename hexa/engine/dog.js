// Peluchín — schnauzer miniatura negro con barba, cejas y patitas blancas.
// Esqueleto simple: 4 patas con codo/rodilla, cola que se mueve, cabeza que mira, lengua al jadear.
const _dogCv = document.createElement('canvas'); _dogCv.width = 360; _dogCv.height = 300;
const DOG = { black: '#17171d', black2: '#2c2c36', white: '#f1eee8', whiteSh: '#c9c4bb', nose: '#08080a', tongue: '#ee6b82', ink: 'rgba(8,6,16,.8)' };

function dogLeg(c, hx, hy, ang, flex, len1, len2, paw, white) {
  const k = [hx + Math.sin(ang) * len1, hy + Math.cos(ang) * len1], a2 = ang + flex, f = [k[0] + Math.sin(a2) * len2, k[1] + Math.cos(a2) * len2];
  limb(c, [hx, hy], k, 15, 11, DOG.black, DOG.black2, DOG.black);
  limb(c, k, f, 11, 9, white ? DOG.whiteSh : DOG.black, white ? DOG.white : DOG.black2, white ? DOG.whiteSh : DOG.black);
  c.fillStyle = DOG.white; c.strokeStyle = DOG.ink; c.lineWidth = 2; c.beginPath(); c.ellipse(f[0] + 4, f[1] + 2, 10, 6, 0, 0, TAU); c.fill(); c.stroke();
}
/** o: {x,y,dir,scale,t,mode:'idle|walk|run|sit|lie|beg|jump',phase,wag(0..2),mouth(0..1),look(-1..1 arriba/abajo),lift,amb,lights,alpha,tilt} */
function drawDog(ctx, o) {
  const t = o.t, dir = o.dir || 1, sc = o.scale || 1, mode = o.mode || 'idle', wag = o.wag ?? 1, ph = o.phase || 0;
  const c = _dogCv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 360, 300); c.translate(170, 240);
  const breathe = Math.sin(t * 3.4) * 1.2;
  const run = mode === 'run', walk = mode === 'walk' || run, sit = mode === 'sit' || mode === 'beg', lie = mode === 'lie';
  let bodyY = -48 + breathe * .4 + (lie ? 26 : 0), bodyRot = sit ? -.62 : 0;
  if (mode === 'jump') bodyRot = -.25;
  const hipB = [-40, bodyY], shF = [34, bodyY];
  const A = run ? .95 : .55, sw = Math.sin(ph * TAU), sw2 = Math.sin(ph * TAU + Math.PI), bounce = run ? Math.abs(Math.sin(ph * TAU)) * 6 : 0;
  c.translate(0, -bounce);
  const legs = (far) => {
    const hind = far ? sw2 : sw, front = far ? sw : sw2, col = far;
    // trasera
    let aH = walk ? hind * A : (sit ? -.5 : 0), fH = walk ? -.3 - Math.max(0, hind) * .7 : (sit ? 1.7 : .35);
    const hx = -38 + (sit ? -14 : 0), hy = bodyY + 10 + (sit ? 12 : 0) + (lie ? 8 : 0);
    if (sit) { dogLeg(c, hx, hy, 1.15, -1.7, 22, 20, 0, far); }
    else dogLeg(c, hx, hy, aH + (lie ? 1.2 : 0), fH + (lie ? -1.2 : 0), 24, 24, 0, far);
    // delantera
    let aF = walk ? front * A : (sit ? .05 : (mode === 'beg' ? 1.0 : 0)), fF = walk ? -.25 - Math.max(0, front) * .6 : (mode === 'beg' ? -.2 : .12);
    dogLeg(c, 32, bodyY + 8, aF + (lie ? 1.35 : 0), fF + (lie ? -1.2 : 0), 24, 22, 0, far);
  };
  c.save();
  if (sit) { c.translate(-40, bodyY); c.rotate(bodyRot); c.translate(40, -bodyY); c.translate(0, 20); }
  if (mode === 'jump') { c.translate(0, -(o.lift || 0)); c.translate(-10, bodyY); c.rotate(bodyRot); c.translate(10, -bodyY); }
  legs(true);
  // cola
  const wg = Math.sin(t * 18) * .45 * wag + (o.tailUp ?? 0);
  c.save(); c.translate(-54, bodyY - 12); c.rotate(-1.0 + wg); c.fillStyle = DOG.black; c.strokeStyle = DOG.ink; c.lineWidth = 2.2; c.beginPath(); c.roundRect(-4, -26, 9, 28, 4); c.fill(); c.stroke(); c.restore();
  // cuerpo
  const bg = c.createLinearGradient(0, bodyY - 28, 0, bodyY + 26); bg.addColorStop(0, DOG.black2); bg.addColorStop(1, DOG.black);
  c.fillStyle = bg; c.strokeStyle = DOG.ink; c.lineWidth = 2.4; c.beginPath(); c.ellipse(-2, bodyY, 58, 27 + breathe * .4, 0, 0, TAU); c.fill(); c.stroke();
  // pecho blanco + sal y pimienta
  c.fillStyle = DOG.white; c.beginPath(); c.moveTo(26, bodyY - 12); c.quadraticCurveTo(44, bodyY + 4, 32, bodyY + 24); c.quadraticCurveTo(18, bodyY + 10, 26, bodyY - 12); c.fill();
  c.fillStyle = 'rgba(200,200,215,.28)'; const r = rng(77); for (let i = 0; i < 40; i++) { c.fillRect(-52 + r() * 96, bodyY - 20 + r() * 38, 2, 2); }
  legs(false);
  // cuello + cabeza
  const lk = o.look || 0, tilt = o.tilt || 0, hdx = 52, hdy = bodyY - 36 - lk * 8;
  c.save(); c.translate(hdx, hdy); c.rotate(-.1 - lk * .35 + tilt + Math.sin(t * 2.3) * .02);
  limb(c, [-18, 22], [0, 0], 24, 22, DOG.black, DOG.black2, DOG.black);
  // orejas dobladas
  const earF = Math.sin(t * 12) * (o.earTwitch || 0) * .2;
  c.fillStyle = DOG.black; c.strokeStyle = DOG.ink; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-6, -16); c.quadraticCurveTo(-4 + earF * 20, -38, 14 + earF * 20, -30); c.quadraticCurveTo(10, -18, 8, -12); c.closePath(); c.fill(); c.stroke();
  // cráneo
  c.fillStyle = DOG.black2; c.beginPath(); c.ellipse(6, -4, 22, 19, 0, 0, TAU); c.fill(); c.stroke();
  // hocico blanco + barba
  const mo = o.mouth || 0;
  c.fillStyle = DOG.black2; c.beginPath(); c.roundRect(14, -6, 34, 16, 8); c.fill(); c.stroke();
  if (mo > .1) { c.fillStyle = '#4a1218'; c.beginPath(); c.roundRect(18, 6, 28, 5 + mo * 12, 6); c.fill(); c.fillStyle = DOG.tongue; c.beginPath(); c.ellipse(34, 11 + mo * 8, 9, 5 + mo * 6, .2, 0, TAU); c.fill(); }
  c.fillStyle = DOG.white; c.strokeStyle = DOG.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(18, 2); c.quadraticCurveTo(34, 6, 52, 4); c.lineTo(50, 22 + mo * 6); for (let i = 0; i < 5; i++) c.lineTo(46 - i * 6, 30 + mo * 6 + (i % 2) * 5); c.quadraticCurveTo(14, 24, 18, 2); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = DOG.nose; c.beginPath(); c.ellipse(52, -2, 7, 5.5, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(49, -5, 3, 2);
  // ojo + cejas peludas
  const bl = ((t + (o.seed || 0)) % 3.6) < .12 ? .15 : 1;
  c.fillStyle = '#0a0a0e'; c.beginPath(); c.ellipse(22, -8, 5, 6 * bl, 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(23.5, -10, 1.8, 0, TAU); c.fill();
  c.fillStyle = DOG.white; c.strokeStyle = DOG.ink; c.lineWidth = 1.8; c.beginPath(); c.moveTo(10, -14 - (o.brow || 0) * 3); c.quadraticCurveTo(24, -26 - (o.brow || 0) * 4, 38, -16); c.lineTo(36, -10); c.quadraticCurveTo(24, -17, 12, -8); c.closePath(); c.fill(); c.stroke();
  c.restore();
  c.restore();
  // iluminación
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop';
  if (o.amb) { c.fillStyle = `rgba(${o.amb[0]},${o.amb[1]},${o.amb[2]},${o.amb[3]})`; c.fillRect(0, 0, 360, 300); }
  for (const l of o.lights || []) { const lx = ((l.x - o.x) * dir) / sc + 170, ly = (l.y - o.y) / sc + 240, g = c.createRadialGradient(lx, ly, 0, lx, ly, l.r / sc); g.addColorStop(0, rgba(l.col, l.a)); g.addColorStop(1, rgba(l.col, 0)); c.fillStyle = g; c.fillRect(0, 0, 360, 300); }
  c.restore();
  ctx.save(); ctx.translate(o.x, o.y);
  const shW = 70 * sc, sg = ctx.createRadialGradient(0, 0, 0, 0, 0, shW); sg.addColorStop(0, 'rgba(0,0,0,.5)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save(); ctx.scale(1, .16); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, shW, 0, TAU); ctx.fill(); ctx.restore();
  ctx.globalAlpha = o.alpha ?? 1; ctx.scale(dir * sc, sc); ctx.drawImage(_dogCv, -170, -240); ctx.restore();
}

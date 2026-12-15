// La Sombra — villano de humo con cuerpo procedural, ojos brillantes, corona hexagonal y garras.
function drawSombra(ctx, o) {
  // o: {x,y(suelo),scale,t,appear(0..1),talk(0..1),lunge(0..1),hit(0..1),dir:-1 (mira a la izquierda)}
  const { t } = o, ap = o.appear, sc = (o.scale || 1) * (.9 + .1 * EASE.out(ap)), dir = o.dir ?? -1;
  if (ap <= 0) return;
  ctx.save(); ctx.translate(o.x, o.y); ctx.scale(dir * sc * -1 * -1, sc); ctx.globalAlpha = clamp(ap * 1.6);
  const H = 380, sway = Math.sin(t * 1.6) * 5, hitShake = (o.hit || 0) * Math.sin(t * 90) * 6;
  ctx.translate(hitShake, 0);
  // aura roja de fondo
  glow(ctx, 0, -H * .55, 260, [150, 20, 60], .28 * ap);
  // humo en la base
  particles(ctx, { t0: 0, rate: 40, life: 2.2, seed: 77, alpha: .5, size: [16, 46], shrink: false, comp: 'source-over',
    pos: (i, b, r) => [(r() - .5) * 120, -(r() * 20)], vel: r => [(r() - .5) * 26, -(20 + r() * 40)],
    col: (r, u) => [14 + r() * 10, 8, 26 + r() * 14] }, t * 1 + 3);
  // capa / cuerpo
  const wob = (k, a) => Math.sin(t * 2.2 + k) * a;
  const body = ctx.createLinearGradient(0, -H, 0, 0); body.addColorStop(0, '#0b0715'); body.addColorStop(.6, '#150b26'); body.addColorStop(1, '#05030a');
  ctx.fillStyle = body; ctx.strokeStyle = 'rgba(190,40,80,.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-34, -H + 70 + sway);
  ctx.bezierCurveTo(-90, -H + 120, -120 + wob(0, 6), -160, -112 + wob(1, 8), 6);
  for (let i = 0; i < 7; i++) { const x0 = -112 + i * 32, x1 = x0 + 32; ctx.quadraticCurveTo(x0 + 16 + wob(i, 5), 22 + (i % 2) * 18 + wob(i * 2, 6), x1, 6 + wob(i + 3, 3)); }
  ctx.bezierCurveTo(124 + wob(5, 6), -150, 96, -H + 130, 36, -H + 70 + sway); ctx.closePath(); ctx.fill(); ctx.stroke();
  // vetas de humo interior
  ctx.save(); ctx.clip(); ctx.globalAlpha = .35;
  for (let i = 0; i < 6; i++) { ctx.strokeStyle = i % 2 ? '#3a1456' : '#1d0a33'; ctx.lineWidth = 14; ctx.beginPath(); const x = -80 + i * 32; ctx.moveTo(x, 0); ctx.bezierCurveTo(x + 50 + wob(i, 20), -90, x - 40, -200, x + 20 + wob(i + 1, 25), -H + 90); ctx.stroke(); }
  ctx.restore();
  // brazos (el frontal ataca al hacer lunge hacia -x, local = hacia Hensel)
  const arm = (side, reach) => {
    const sx = -side * 52, sy = -H + 130, ex = sx - side * (40 + reach * 210) * 1 + wob(side, 6), ey = -H + 230 - reach * 60 + wob(side + 2, 8);
    ctx.fillStyle = '#10091d'; ctx.strokeStyle = 'rgba(190,40,80,.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx, sy - 14); ctx.quadraticCurveTo((sx + ex) / 2, sy + 70 - reach * 40, ex, ey); ctx.quadraticCurveTo((sx + ex) / 2, sy + 100 - reach * 40, sx, sy + 20); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#d9d0e8'; ctx.lineWidth = 3.2; ctx.lineCap = 'round'; // garras
    for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(ex, ey); ctx.quadraticCurveTo(ex - side * 18, ey + k * 7, ex - side * (46 + reach * 10), ey + k * 13 + 6); ctx.stroke(); }
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, ex - side * 30, ey, 34, [255, 40, 70], .5 * (.4 + reach)); ctx.globalCompositeOperation = 'source-over';
  };
  arm(-1, (o.lunge || 0)); // se estira hacia delante (-x local)
  arm(1, 0);
  // capucha / cabeza
  const hy = -H + 62 + sway;
  ctx.fillStyle = '#0a0612'; ctx.strokeStyle = 'rgba(190,40,80,.5)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-44, hy + 50); ctx.quadraticCurveTo(-54, hy - 10, -22, hy - 46); ctx.lineTo(0, hy - 92); ctx.lineTo(24, hy - 44); ctx.quadraticCurveTo(52, hy - 8, 42, hy + 50); ctx.quadraticCurveTo(0, hy + 70, -44, hy + 50); ctx.closePath(); ctx.fill(); ctx.stroke();
  // cuernos hexagonales
  for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sd * 26, hy - 36); ctx.quadraticCurveTo(sd * 64, hy - 70, sd * 54, hy - 118); ctx.quadraticCurveTo(sd * 40, hy - 74, sd * 14, hy - 56); ctx.closePath(); ctx.fillStyle = '#1b0d2a'; ctx.fill(); ctx.stroke(); }
  // rostro vacío con ojos
  const face = ctx.createRadialGradient(-6, hy + 6, 4, -6, hy + 6, 44); face.addColorStop(0, '#000'); face.addColorStop(1, '#07030c');
  ctx.fillStyle = face; ctx.beginPath(); ctx.ellipse(-4, hy + 8, 30, 38, 0, 0, TAU); ctx.fill();
  const flick = .85 + .15 * Math.sin(t * 17), eyeA = clamp(ap * 2 - .5) * flick, ang = o.talk > .1 ? 0 : 0;
  for (const [ex, ey, w] of [[-18, hy + 2, 13], [10, hy + 2, 11]]) {
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(-.25 * (ex < 0 ? -1 : 1) * .0 + (ex < 0 ? .38 : -.38));
    glow(ctx, 0, 0, 44, [255, 30, 60], .8 * eyeA);
    ctx.fillStyle = `rgba(255,235,235,${eyeA})`; ctx.beginPath(); ctx.ellipse(0, 0, w, 4.4, 0, 0, TAU); ctx.fill(); ctx.restore();
  }
  // boca (aparece al hablar)
  const tk = o.talk || 0;
  if (tk > .05) { ctx.strokeStyle = `rgba(255,70,90,${.5 + tk * .5})`; ctx.lineWidth = 3; ctx.shadowColor = '#ff2a4a'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.moveTo(-26, hy + 34); for (let i = 0; i <= 6; i++) ctx.lineTo(-26 + i * 8, hy + 34 + (i % 2 ? 4 : -2) + tk * 9 * (i % 2 ? 1 : 0)); ctx.stroke(); ctx.shadowBlur = 0; }
  // corona hexagonal giratoria
  hexSigil(ctx, -2, hy - 40, 58, t * .6, [255, 50, 90], .8 * ap, t);
  // brasas
  particles(ctx, { t0: 0, rate: 18, life: 2, seed: 33, size: [1.5, 3.5], pos: (i, b, r) => [(r() - .5) * 140, -(r() * 300)], vel: r => [(r() - .5) * 20, -30 - r() * 50],
    col: () => [255, 80, 100], alpha: .9 }, t + 5);
  ctx.restore();
}

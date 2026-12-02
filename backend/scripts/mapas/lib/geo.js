'use strict';
// Geometría de teselas para los paquetes de mapas (rejilla Web Mercator). Sin dependencias.

const lon2x = (lon, z) => ((lon + 180) / 360) * 2 ** z;
const lat2y = (lat, z) => { const r = (lat * Math.PI) / 180; return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z; };
const x2lon = (x, z) => (x / 2 ** z) * 360 - 180;
const y2lat = (y, z) => { const n = Math.PI - (2 * Math.PI * y) / 2 ** z; return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))); };

/** Bloques (teselas de nivel z) que tocan un Polygon o MultiPolygon en lon/lat. Devuelve [[x, y], ...] ordenado. */
function bloquesQueCubren(geom, z) {
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
  const set = new Set(); const anillos = [];
  for (const p of polys) for (const r of p) anillos.push(r.map(([lo, la]) => [lon2x(lo, z), lat2y(la, z)]));
  let y0 = Infinity, y1 = -Infinity;
  for (const r of anillos) for (const [, y] of r) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  // Bordes: se recorre cada lado con paso de 1/8 de tesela.
  for (const r of anillos) for (let i = 0; i < r.length - 1; i++) {
    const [ax, ay] = r[i], [bx, by] = r[i + 1];
    const st = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 8));
    for (let s = 0; s <= st; s++) { const t = s / st; set.add(`${Math.floor(ax + (bx - ax) * t)},${Math.floor(ay + (by - ay) * t)}`); }
  }
  // Interior: cruces par-impar por fila, al centro de la fila.
  for (let ty = Math.floor(y0); ty <= Math.floor(y1); ty++) {
    const cy = ty + 0.5, xs = [];
    for (const r of anillos) for (let i = 0; i < r.length - 1; i++) {
      const [ax, ay] = r[i], [bx, by] = r[i + 1];
      if ((ay <= cy && by > cy) || (by <= cy && ay > cy)) xs.push(ax + ((cy - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let tx = Math.floor(xs[k]); tx <= Math.floor(xs[k + 1]); tx++) set.add(`${tx},${ty}`);
  }
  return [...set].map((s) => s.split(',').map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

/** Recorte de un segmento a un rectángulo (Liang-Barsky). */
function recortarSegmento(a, b, x0, y0, x1, y1) {
  let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
  const p = [-dx, dx, -dy, dy], q = [a[0] - x0, x1 - a[0], a[1] - y0, y1 - a[1]];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) { if (q[i] < 0) return null; continue; }
    const t = q[i] / p[i];
    if (p[i] < 0) { if (t > t1) return null; if (t > t0) t0 = t; } else { if (t < t0) return null; if (t < t1) t1 = t; }
  }
  return [[a[0] + t0 * dx, a[1] + t0 * dy], [a[0] + t1 * dx, a[1] + t1 * dy]];
}

/** Partes de una línea (coordenadas de tesela) dentro de la celda [tx, tx+1] × [ty, ty+1]. */
function recortarLinea(pts, tx, ty) {
  const partes = []; let cur = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const s = recortarSegmento(pts[i], pts[i + 1], tx, ty, tx + 1, ty + 1);
    if (!s) { cur = null; continue; }
    const ult = cur && cur[cur.length - 1];
    if (!ult || Math.abs(ult[0] - s[0][0]) > 1e-12 || Math.abs(ult[1] - s[0][1]) > 1e-12) { cur = [s[0]]; partes.push(cur); }
    cur.push(s[1]);
  }
  return partes;
}

/** Punto dentro de Polygon o MultiPolygon (lon/lat), regla par-impar. */
function puntoEnPoligono([x, y], geom) {
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
  let dentro = false;
  for (const p of polys) for (const r of p) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

const distanciaM = (a, b) => {
  const r = Math.PI / 180, R = 6371008.8;
  const h = Math.sin(((b[1] - a[1]) * r) / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(((b[0] - a[0]) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

module.exports = { lon2x, lat2y, x2lon, y2lat, bloquesQueCubren, recortarLinea, puntoEnPoligono, distanciaM };

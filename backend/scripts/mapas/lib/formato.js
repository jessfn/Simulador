'use strict';
// Formato de los paquetes de referencia (Diseño §4.2). Determinista: los mismos datos producen los mismos bytes.
//
// Bloque: 'SMB1' (4 bytes) + número de segmentos (1 byte) + largo de cada segmento (uint32, big-endian)
//         + segmentos comprimidos con gzip, uno por umbral de zoom (10, 12, 13, 15 y 17).
// Segmento: JSON {"f":[...]} con características:
//   vía:       { k: 'v', c: 1|2|3, n?: nombre, g: [x0, y0, dx1, dy1, ...] }   (coordenadas en 1e-5 grados; la primera absoluta)
//   localidad: { k: 'l', t: 'u'|'ra'|'rp'|'ag', n: nombre, p: [x, y], id: clave INEGI, s?: 0 }  (s: 0 = no está en el selector AGEEML)
const zlib = require('zlib');
const crypto = require('crypto');

const UMBRALES = [10, 12, 13, 15, 17];
const MAGIA = 'SMB1';

const comparar = (a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b); return x < y ? -1 : x > y ? 1 : 0; };

function gzipDeterminista(buf) {
  const g = zlib.gzipSync(buf, { level: 9 });
  g[9] = 0xff; // sistema operativo "desconocido": el mismo resultado en Windows y Linux
  return g;
}

/** caracteristicas: [{ m: umbral, f: característica }]. */
function codificarBloque(caracteristicas) {
  const partes = UMBRALES.map((u) => gzipDeterminista(Buffer.from(JSON.stringify({ f: caracteristicas.filter((x) => x.m === u).map((x) => x.f).sort(comparar) }))));
  const enc = Buffer.alloc(5 + 4 * UMBRALES.length);
  enc.write(MAGIA, 0, 'latin1'); enc[4] = UMBRALES.length;
  partes.forEach((p, i) => enc.writeUInt32BE(p.length, 5 + 4 * i));
  return Buffer.concat([enc, ...partes]);
}

function decodificarBloque(buf) {
  if (buf.subarray(0, 4).toString('latin1') !== MAGIA) throw new Error('Bloque inválido');
  const n = buf[4]; let o = 5 + 4 * n; const seg = [];
  for (let i = 0; i < n; i++) { const l = buf.readUInt32BE(5 + 4 * i); seg.push(JSON.parse(zlib.gunzipSync(buf.subarray(o, o + l)).toString('utf8')).f); o += l; }
  return seg;
}

const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');

/** JSON canónico: claves ordenadas. La huella del índice se calcula sobre esta forma. */
function canonico(v) {
  if (Array.isArray(v)) return `[${v.map(canonico).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonico(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}

module.exports = { UMBRALES, codificarBloque, decodificarBloque, sha256, canonico, gzipDeterminista };

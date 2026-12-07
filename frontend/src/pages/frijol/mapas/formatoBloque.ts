import type { CaracteristicaBloque } from './tipos';

// Lectura del bloque de referencia (Diseño §4.2): 'SMB1' + número de segmentos (1 byte) + largo de cada segmento
// (uint32 big-endian) + segmentos gzip. Mismo formato que backend/scripts/mapas/lib/formato.js.

const MAGIA = [0x53, 0x4d, 0x42, 0x31]; // "SMB1"

export interface EncabezadoBloque { n: number; inicio: number[]; largo: number[] }

export function leerEncabezado(datos: ArrayBuffer): EncabezadoBloque {
  const v = new DataView(datos);
  if (datos.byteLength < 5 || MAGIA.some((b, i) => v.getUint8(i) !== b)) throw new Error('BLOQUE_INVALIDO');
  const n = v.getUint8(4);
  const inicio: number[] = [], largo: number[] = [];
  let o = 5 + 4 * n;
  for (let i = 0; i < n; i++) { const l = v.getUint32(5 + 4 * i); inicio.push(o); largo.push(l); o += l; }
  if (o !== datos.byteLength) throw new Error('BLOQUE_INVALIDO');
  return { n, inicio, largo };
}

export const puedeDescomprimir = (): boolean => typeof DecompressionStream !== 'undefined';

async function gunzip(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const flujo = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(flujo).text();
}

/** Decodifica un segmento (0 a 4) de un bloque. */
export async function leerSegmento(datos: ArrayBuffer, segmento: number, enc: EncabezadoBloque = leerEncabezado(datos)): Promise<CaracteristicaBloque[]> {
  if (segmento < 0 || segmento >= enc.n) return [];
  const texto = await gunzip(new Uint8Array(datos, enc.inicio[segmento], enc.largo[segmento]));
  const json = JSON.parse(texto) as { f?: CaracteristicaBloque[] };
  return Array.isArray(json.f) ? json.f : [];
}

/** Coordenadas de una vía: la primera absoluta y las demás como diferencias, en 1e-5 grados. Devuelve [lon, lat] en grados. */
export function coordenadasVia(g: number[]): Array<[number, number]> {
  const r: Array<[number, number]> = [];
  let x = 0, y = 0;
  for (let i = 0; i + 1 < g.length; i += 2) {
    if (i === 0) { x = g[0]; y = g[1]; } else { x += g[i]; y += g[i + 1]; }
    r.push([x / 1e5, y / 1e5]);
  }
  return r;
}

// ── SHA-256 ─────────────────────────────────────────────────────────────────────────────────────────────────────
// crypto.subtle solo existe en contextos seguros (HTTPS o localhost). Para pruebas en red local por HTTP se usa una
// implementación propia (FIPS 180-4), sin dependencias nuevas. Las dos dan el mismo resultado (ver pruebas).
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function sha256Js(datos: Uint8Array): string {
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const largo = datos.length;
  const total = ((largo + 9 + 63) >> 6) << 6;
  const m = new Uint8Array(total);
  m.set(datos); m[largo] = 0x80;
  const dv = new DataView(m.buffer);
  dv.setUint32(total - 8, Math.floor(largo / 0x20000000)); dv.setUint32(total - 4, (largo << 3) >>> 0);
  const w = new Uint32Array(64);
  for (let o = 0; o < total; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15], b = w[i - 2];
      const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
      const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const t1 = (hh + S1 + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  }
  return Array.from(h, (x) => x.toString(16).padStart(8, '0')).join('');
}

const hex = (b: ArrayBuffer): string => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');

/** SHA-256 hexadecimal. Usa crypto.subtle si existe; si no, la implementación propia. */
export async function sha256(datos: Uint8Array): Promise<string> {
  const subtle = typeof crypto !== 'undefined' ? crypto.subtle : undefined;
  if (subtle) {
    try {
      const copia = new Uint8Array(datos.byteLength); copia.set(datos);
      return hex(await subtle.digest('SHA-256', copia.buffer));
    } catch { /* contexto no seguro: se usa la implementación propia */ }
  }
  return sha256Js(datos);
}

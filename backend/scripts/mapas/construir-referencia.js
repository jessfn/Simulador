#!/usr/bin/env node
/**
 * Constructor de paquetes de referencia vectorial (Etapa 1) para los mapas sin conexión de Frijol.
 *
 * Fuentes: SOLO productos oficiales del INEGI registrados en fuentes.json (R9.1):
 *   - Marco Geoestadístico 2025 (00mun para límites y delimitación; 00l y 00lpr para la posición de las localidades).
 *   - Red Nacional de Caminos 2025 (red_vial: carreteras, caminos y veredas; ESCALA_VIS da el zoom mínimo).
 *   - AGEEML tal como está en la migración 0012 (claves y nombres de localidades, para coincidir con el selector).
 *
 * Salida (MAPAS_DIR): una carpeta por municipio con indice.json y datos.bin, y catalogo.json. Determinista: reconstruir con
 * los mismos datos no cambia ninguna huella. Requiere GDAL (ogr2ogr). No usa base de datos ni red.
 *
 * Uso:
 *   node backend/scripts/mapas/construir-referencia.js --mg <carpeta con 00mun.shp, 00l.shp, 00lpr.shp> --rnc <rnc2025.gpkg>
 *        --salida <MAPAS_DIR> [--estados 11,07] [--municipios 11035,11009] [--margen 500] [--reporte <archivo.json>]
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const readline = require('readline');
const { ogr2ogr, versionGdal } = require('./lib/gdal');
const { lon2x, lat2y, x2lon, y2lat, bloquesQueCubren, recortarLinea, puntoEnPoligono } = require('./lib/geo');
const { UMBRALES, codificarBloque, sha256, canonico } = require('./lib/formato');

const ZB = 12;
const CAPA = 'ref', BANDA = 'r1';
const FUENTES = JSON.parse(fs.readFileSync(path.join(__dirname, 'fuentes.json'), 'utf8'));
const FUENTES_USADAS = ['inegi-mg-2025', 'inegi-rnc-2025', 'inegi-ageeml-0012'];
const MIGRACION_0012 = path.resolve(__dirname, '../../db/migrations/0012_catalogo_localidades.sql');

// ── Clasificación (validada en T1.5; Diseño §4.2) ───────────────────────────────────────────────────────────────
const M_POR_ESCALA = { 1: 10, 2: 12, 3: 13, 4: 15, 5: 17 };
const claseVia = (t) => (/^(Carretera|Enlace|Periférico|Viaducto|Autopista)$/i.test(t || '') ? 1 : /^(Vereda|Andador|Peatonal)$/i.test(t || '') ? 3 : 2);
const zoomLocalidad = (t) => ({ u: 10, ra: 13, rp: 15, ag: 15 }[t]);

function opcion(nombre, porOmision) { const i = process.argv.indexOf(`--${nombre}`); return i > 0 ? process.argv[i + 1] : porOmision; }
const lista = (v) => (v ? String(v).split(',').map((s) => s.trim()).filter(Boolean) : []);
const q5 = (v) => Math.round(v * 1e5);

/** Guardia de fuentes (R9.1): solo INEGI, registradas y completas. */
function verificarFuentes() {
  for (const id of FUENTES_USADAS) {
    const f = FUENTES.fuentes[id];
    if (!f) throw new Error(`Fuente no registrada en fuentes.json: ${id}`);
    if (f.productor !== 'INEGI' || !/^inegi-/.test(id)) throw new Error(`La fuente ${id} no es un producto oficial del INEGI. El constructor se niega a usarla.`);
    for (const c of ['producto', 'version', 'enlace', 'licencia', 'atribucion']) if (!f[c]) throw new Error(`La fuente ${id} no tiene ${c}.`);
  }
  if (!FUENTES.terminos || !FUENTES.terminos.consultados) throw new Error('fuentes.json no registra la fecha de consulta de los términos.');
}

async function leerSeq(archivo, alLeer) {
  const rl = readline.createInterface({ input: fs.createReadStream(archivo, 'utf8'), crlfDelay: Infinity });
  for await (const linea of rl) { const l = linea.replace(/^\u001e/, '').trim(); if (l) alLeer(JSON.parse(l)); }
}

function leerAgeeml() {
  const t = fs.readFileSync(MIGRACION_0012, 'utf8');
  const m = new Map();
  for (const x of t.matchAll(/^\('(\d{9})','(\d{5})','((?:[^']|'')*)','([UR])',(-?[\d.]+),(-?[\d.]+)\)/gm)) m.set(x[1], { municipio: x[2], nombre: x[3].replace(/''/g, "'"), ambito: x[4], lat: +x[5], lon: +x[6] });
  return m;
}

function bboxDeBloques(bloques) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of bloques) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); }
  return [x2lon(x0, ZB), y2lat(y1, ZB), x2lon(x1, ZB), y2lat(y0, ZB)]; // [oeste, sur, este, norte]
}

/**
 * Todas las localidades del Marco (todo el país), leídas una sola vez. La posición es el punto de 00lpr si existe; si no,
 * el punto interior del polígono de 00l. Así la posición no depende del área que se construye y un bloque fronterizo
 * tiene el mismo contenido desde cualquier estado.
 */
async function leerLocalidadesMarco(mg, tmp) {
  const fL = path.join(tmp, 'marco_00l.geojsonl'), fLpr = path.join(tmp, 'marco_00lpr.geojsonl');
  ogr2ogr(['-f', 'GeoJSONSeq', fL, path.join(mg, '00l.shp'), '-dialect', 'SQLite', '-sql', 'SELECT CVEGEO, NOMGEO, AMBITO, ST_PointOnSurface(geometry) AS geometry FROM "00l"', '-s_srs', 'EPSG:6372', '-t_srs', 'EPSG:4326', '-lco', 'COORDINATE_PRECISION=7']);
  ogr2ogr(['-f', 'GeoJSONSeq', fLpr, path.join(mg, '00lpr.shp'), '-select', 'CVEGEO,NOMGEO,PLANO', '-t_srs', 'EPSG:4326', '-lco', 'COORDINATE_PRECISION=7']);
  const loc = new Map();
  await leerSeq(fL, (f) => loc.set(f.properties.CVEGEO, { id: f.properties.CVEGEO, nombre: f.properties.NOMGEO, ambito: f.properties.AMBITO, amanzanada: true, p: f.geometry.coordinates }));
  await leerSeq(fLpr, (f) => { const o = loc.get(f.properties.CVEGEO); loc.set(f.properties.CVEGEO, { id: f.properties.CVEGEO, nombre: f.properties.NOMGEO, ambito: o ? o.ambito : 'Rural', amanzanada: !!o || f.properties.PLANO === 'Si', p: f.geometry.coordinates }); });
  fs.rmSync(fL, { force: true }); fs.rmSync(fLpr, { force: true });
  const coords = new Set([...loc.values()].map((x) => `${q5(x.p[0])},${q5(x.p[1])}`));
  return { loc, coords };
}

async function construirEstado(estado, { mg, rnc, salida, margen, municipiosFiltro, ageeml, marco, tmp, reporte }) {
  const d = path.join(tmp, estado); fs.mkdirSync(d, { recursive: true });
  // 1) Municipios del estado: polígono y polígono con margen (calculados en metros, EPSG:6372).
  if (!/^\d{2}$/.test(estado)) throw new Error(`Clave de estado inválida: ${estado}`);
  const fMun = path.join(d, 'mun.geojson'), fMar = path.join(d, 'margen.geojson'), fMunArea = path.join(d, 'mun_area.geojson');
  ogr2ogr(['-f', 'GeoJSON', fMun, path.join(mg, '00mun.shp'), '-dialect', 'SQLite', '-sql', `SELECT CVEGEO AS municipio_id, NOMGEO AS nombre, geometry FROM "00mun" WHERE CVE_ENT = '${estado}' ORDER BY CVEGEO`, '-t_srs', 'EPSG:4326']);
  ogr2ogr(['-f', 'GeoJSON', fMar, path.join(mg, '00mun.shp'), '-dialect', 'SQLite', '-sql', `SELECT CVEGEO AS municipio_id, ST_Buffer(geometry, ${margen}) AS geometry FROM "00mun" WHERE CVE_ENT = '${estado}' ORDER BY CVEGEO`, '-t_srs', 'EPSG:4326']);
  const municipios = JSON.parse(fs.readFileSync(fMun, 'utf8')).features;
  const margenes = new Map(JSON.parse(fs.readFileSync(fMar, 'utf8')).features.map((f) => [f.properties.municipio_id, f.geometry]));
  const elegidos = municipios.filter((m) => !municipiosFiltro.length || municipiosFiltro.includes(m.properties.municipio_id));
  if (!elegidos.length) return [];

  // 2) Bloques de cada municipio (polígono con margen) y unión del estado.
  const bloquesMun = new Map(); const todos = new Map();
  for (const m of elegidos) {
    const b = bloquesQueCubren(margenes.get(m.properties.municipio_id), ZB);
    bloquesMun.set(m.properties.municipio_id, b);
    for (const [x, y] of b) todos.set(`${x}/${y}`, [x, y]);
  }
  const bbox = bboxDeBloques([...todos.values()]);
  const spat = ['-spat', ...bbox.map(String), '-spat_srs', 'EPSG:4326'];

  // 3) Vías y localidades en el área de todos los bloques. La extracción por rectángulo incluye todo lo que toca cada
  //    bloque, así un bloque compartido entre estados tiene el mismo contenido sin importar desde qué estado se construya.
  const fVias = path.join(d, 'vias.geojsonl');
  ogr2ogr(['-f', 'GeoJSONSeq', fVias, rnc, 'red_vial', ...spat, '-select', 'TIPO_VIAL,NOMBRE,ESCALA_VIS', '-t_srs', 'EPSG:4326', '-lco', 'COORDINATE_PRECISION=7']);
  // Con -sql no se admite -spat_srs: el filtro por rectángulo va dentro de la consulta (rectángulo en EPSG:4326 llevado a EPSG:6372).
  // Municipios de cualquier estado que tocan el área: para validar localidades solo-AGEEML de bloques fronterizos.
  ogr2ogr(['-f', 'GeoJSON', fMunArea, path.join(mg, '00mun.shp'), '-dialect', 'SQLite', '-sql', `SELECT CVEGEO AS municipio_id, geometry FROM "00mun" WHERE MbrIntersects(SetSRID(geometry, 6372), ST_Transform(BuildMbr(${bbox.join(', ')}, 4326), 6372)) = 1`, '-s_srs', 'EPSG:6372', '-t_srs', 'EPSG:4326']);

  const contenido = new Map([...todos.keys()].map((k) => [k, []]));
  // Vías recortadas por bloque.
  let vias = 0;
  await leerSeq(fVias, (f) => {
    const p = f.properties; const m = M_POR_ESCALA[p.ESCALA_VIS] ?? 17; const c = claseVia(p.TIPO_VIAL);
    const nombre = p.NOMBRE && p.NOMBRE !== 'N/A' && p.NOMBRE !== 'N/D' ? p.NOMBRE : undefined;
    const lineas = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const ln of lineas) {
      const t = ln.map(([lo, la]) => [lon2x(lo, ZB), lat2y(la, ZB)]);
      let a = Infinity, b = Infinity, cc = -Infinity, dd = -Infinity;
      for (const [x, y] of t) { a = Math.min(a, x); b = Math.min(b, y); cc = Math.max(cc, x); dd = Math.max(dd, y); }
      for (let tx = Math.floor(a); tx <= Math.floor(cc); tx++) for (let ty = Math.floor(b); ty <= Math.floor(dd); ty++) {
        const lista = contenido.get(`${tx}/${ty}`); if (!lista) continue;
        for (const parte of recortarLinea(t, tx, ty)) {
          if (parte.length < 2) continue;
          const g = []; let px = 0, py = 0;
          parte.forEach((pt, i) => { const x = q5(x2lon(pt[0], ZB)), y = q5(y2lat(pt[1], ZB)); if (i === 0) g.push(x, y); else g.push(x - px, y - py); px = x; py = y; });
          lista.push({ m, f: nombre ? { k: 'v', c, n: nombre, g } : { k: 'v', c, g } });
        }
      }
    }
    vias++;
  });

  // Localidades: posición del Marco (00lpr; si no, punto interior de 00l); nombre y clave de AGEEML cuando existe.
  const r = reporte.localidades;
  for (const x of marco.loc.values()) {
    const k = `${Math.floor(lon2x(x.p[0], ZB))}/${Math.floor(lat2y(x.p[1], ZB))}`;
    if (!contenido.has(k)) continue;
    const a = ageeml.get(x.id);
    const t = x.ambito === 'Urbana' ? 'u' : x.amanzanada ? 'ra' : 'rp';
    const f = { k: 'l', t, n: a ? a.nombre : x.nombre, p: [q5(x.p[0]), q5(x.p[1])], id: x.id };
    if (!a) { f.s = 0; r.solo_marco.add(x.id); } else { r.homologadas.add(x.id); if (a.nombre !== x.nombre) r.nombre_ageeml_distinto.add(x.id); }
    contenido.get(k).push({ m: zoomLocalidad(t), f });
  }
  // Localidades que solo están en AGEEML: se incluyen solo si su coordenada cae dentro de su municipio (Marco 2025) y no
  // coincide con la posición de otra localidad del Marco (coordenadas mal asignadas, hallazgo de T1.5).
  // Se evalúan las de todos los estados que caen en los bloques, así un bloque fronterizo tiene el mismo contenido
  // (y la misma huella) sin importar desde qué estado se construya.
  const poligonoMun = new Map(JSON.parse(fs.readFileSync(fMunArea, 'utf8')).features.map((m) => [m.properties.municipio_id, m.geometry]));
  for (const [id, a] of ageeml) {
    if (marco.loc.has(id)) continue; // está en el Marco (en este estado o en otro): se usa la posición del Marco
    const k = `${Math.floor(lon2x(a.lon, ZB))}/${Math.floor(lat2y(a.lat, ZB))}`;
    if (!contenido.has(k)) continue;
    const geom = poligonoMun.get(a.municipio);
    if (!geom || !puntoEnPoligono([a.lon, a.lat], geom)) { r.solo_ageeml_excluidas.set(id, { id, nombre: a.nombre, motivo: 'coordenada fuera de su municipio' }); continue; }
    if (marco.coords.has(`${q5(a.lon)},${q5(a.lat)}`)) { r.solo_ageeml_excluidas.set(id, { id, nombre: a.nombre, motivo: 'coordenada igual a otra localidad del Marco' }); continue; }
    contenido.get(k).push({ m: zoomLocalidad('ag'), f: { k: 'l', t: 'ag', n: a.nombre, p: [q5(a.lon), q5(a.lat)], id } });
    r.solo_ageeml_incluidas.add(id);
  }

  // 4) Bloques codificados (uno por celda, global) y un paquete por municipio.
  const bloques = new Map();
  for (const [k, c] of contenido) { const buf = codificarBloque(c); bloques.set(k, { buf, h: sha256(buf) }); }
  const version = `${FUENTES.fuentes['inegi-mg-2025'].version}+${FUENTES.fuentes['inegi-rnc-2025'].version}`;
  const atribucion = FUENTES_USADAS.map((id) => FUENTES.fuentes[id].atribucion).concat(FUENTES.aviso_transformacion);
  const paquetes = [];
  for (const m of elegidos) {
    const mid = m.properties.municipio_id; const id = `${mid}-${CAPA}-${BANDA}`;
    const lista = bloquesMun.get(mid); let o = 0; const partes = []; const indiceBloques = [];
    for (const [x, y] of lista) { const b = bloques.get(`${x}/${y}`); indiceBloques.push({ i: `${CAPA}/${ZB}/${x}/${y}`, o, l: b.buf.length, h: b.h }); partes.push(b.buf); o += b.buf.length; }
    const indice = {
      v: 1, paquete: id, municipio_id: mid, estado_id: estado, capa: CAPA, banda: BANDA, version,
      fuentes: FUENTES_USADAS.map((fid) => ({ id: fid, producto: FUENTES.fuentes[fid].producto, atribucion: FUENTES.fuentes[fid].atribucion, licencia: FUENTES.fuentes[fid].licencia })),
      rejilla: { zb: ZB }, umbrales: UMBRALES, margen_m: margen, bbox: bboxDeBloques(lista).map((v) => Math.round(v * 1e5) / 1e5),
      bytes: o, n: indiceBloques.length, bloques: indiceBloques,
    };
    const texto = canonico(indice);
    const carpeta = path.join(salida, id); fs.mkdirSync(carpeta, { recursive: true });
    fs.writeFileSync(path.join(carpeta, 'datos.bin.tmp'), Buffer.concat(partes));
    fs.writeFileSync(path.join(carpeta, 'indice.json.tmp'), texto);
    fs.renameSync(path.join(carpeta, 'datos.bin.tmp'), path.join(carpeta, 'datos.bin'));
    fs.renameSync(path.join(carpeta, 'indice.json.tmp'), path.join(carpeta, 'indice.json'));
    paquetes.push({ id, municipio_id: mid, estado_id: estado, capa: CAPA, banda: BANDA, version, indice_sha256: sha256(texto), bytes: o, bloques: indiceBloques.length, bbox: indice.bbox, fecha_cartografia: '2025-12-15', atribucion, carpeta: id });
  }
  reporte.estados.push({ estado, municipios: elegidos.length, bloques: bloques.size, vias_rnc: vias, bytes_bloques_unicos: [...bloques.values()].reduce((s, b) => s + b.buf.length, 0) });
  return paquetes;
}

async function principal() {
  verificarFuentes();
  const mg = opcion('mg'), rnc = opcion('rnc'), salida = opcion('salida') ? path.resolve(opcion('salida')) : null;
  if (!mg || !rnc || !salida) { console.error('Uso: node construir-referencia.js --mg <carpeta> --rnc <rnc2025.gpkg> --salida <MAPAS_DIR> [--estados 11,07] [--municipios 11035]'); process.exit(2); }
  for (const f of ['00mun.shp', '00l.shp', '00lpr.shp']) if (!fs.existsSync(path.join(mg, f))) throw new Error(`Falta ${f} en ${mg}`);
  if (!fs.existsSync(rnc)) throw new Error(`No existe ${rnc}`);
  const margen = Number(opcion('margen', 500));
  if (!Number.isFinite(margen) || margen < 0 || margen > 10000) throw new Error('--margen debe ser un número de metros entre 0 y 10000');
  const municipiosFiltro = lista(opcion('municipios'));
  const estados = lista(opcion('estados')).length ? lista(opcion('estados')) : municipiosFiltro.length ? [...new Set(municipiosFiltro.map((m) => m.slice(0, 2)))] : Array.from({ length: 32 }, (_, i) => String(i + 1).padStart(2, '0'));
  fs.mkdirSync(salida, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'simac-ref-'));
  const ageeml = leerAgeeml();
  const marco = await leerLocalidadesMarco(mg, tmp);
  const reporte = { gdal: versionGdal(), estados: [], localidades: { homologadas: new Set(), nombre_ageeml_distinto: new Set(), solo_marco: new Set(), solo_ageeml_incluidas: new Set(), solo_ageeml_excluidas: new Map() } };
  const nuevos = [];
  try {
    for (const e of estados) {
      const t0 = Date.now();
      nuevos.push(...await construirEstado(e, { mg, rnc, salida, margen, municipiosFiltro, ageeml, marco, tmp, reporte }));
      console.error(`estado ${e}: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  // Catálogo: se conservan los paquetes de otros estados ya construidos.
  const rutaCat = path.join(salida, 'catalogo.json');
  let cat = { v: 1, generado_en: '', paquetes: {} };
  if (fs.existsSync(rutaCat)) cat = JSON.parse(fs.readFileSync(rutaCat, 'utf8'));
  for (const p of nuevos) cat.paquetes[p.id] = p;
  cat.paquetes = Object.fromEntries(Object.entries(cat.paquetes).sort(([a], [b]) => (a < b ? -1 : 1)));
  cat.generado_en = new Date().toISOString();
  fs.writeFileSync(rutaCat + '.tmp', JSON.stringify(cat, null, 1));
  fs.renameSync(rutaCat + '.tmp', rutaCat);
  const L = reporte.localidades;
  const res = {
    gdal: reporte.gdal, salida, paquetes_construidos: nuevos.length, bytes: nuevos.reduce((s, p) => s + p.bytes, 0), estados: reporte.estados,
    localidades: { homologadas_con_ageeml: L.homologadas.size, nombre_ageeml_distinto_del_marco: L.nombre_ageeml_distinto.size, solo_en_marco: L.solo_marco.size, solo_en_ageeml_incluidas: L.solo_ageeml_incluidas.size, solo_en_ageeml_excluidas: L.solo_ageeml_excluidas.size, excluidas: [...L.solo_ageeml_excluidas.values()].sort((a, b) => (a.id < b.id ? -1 : 1)) },
    paquetes: nuevos.map((p) => ({ id: p.id, bytes: p.bytes, bloques: p.bloques, indice_sha256: p.indice_sha256 })),
  };
  const rep = opcion('reporte'); if (rep) fs.writeFileSync(rep, JSON.stringify(res, null, 2) + '\n');
  console.log(JSON.stringify({ ...res, paquetes: `${res.paquetes.length} (ver --reporte)`, localidades: { ...res.localidades, excluidas: res.localidades.excluidas.length } }, null, 2));
}

if (require.main === module) principal().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
module.exports = { claseVia, M_POR_ESCALA, zoomLocalidad };

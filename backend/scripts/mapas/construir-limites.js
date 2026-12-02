#!/usr/bin/env node
/**
 * Límites municipales por estado (backend/data/mapas/limites/<estado>.geojson) a partir de la capa 00mun del
 * Marco Geoestadístico 2025: simplificados a 100 m en EPSG:6372, solo partes poligonales, WGS84 y 5 decimales.
 * Mismo procedimiento validado en T1.2. Requiere GDAL (ogr2ogr). Resultado determinista.
 *
 * Uso:
 *   node backend/scripts/mapas/construir-limites.js --mg <carpeta con 00mun.shp> [--salida backend/data/mapas/limites]
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ogr2ogr, versionGdal } = require('./lib/gdal');
const { aMultiPoligono } = require('./validacion/normalizar-limites');

function opcion(nombre, porOmision) {
  const i = process.argv.indexOf(`--${nombre}`);
  return i > 0 ? process.argv[i + 1] : porOmision;
}

function principal() {
  const mg = opcion('mg');
  const salida = path.resolve(opcion('salida', path.join(__dirname, '../../data/mapas/limites')));
  if (!mg || !fs.existsSync(path.join(mg, '00mun.shp'))) { console.error('Indica --mg <carpeta con 00mun.shp>'); process.exit(2); }
  fs.mkdirSync(salida, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'simac-limites-'));
  const resumen = [];
  try {
    for (let n = 1; n <= 32; n++) {
      const e = String(n).padStart(2, '0');
      const t = path.join(tmp, `${e}.geojson`);
      ogr2ogr(['-f', 'GeoJSON', t, path.join(mg, '00mun.shp'), '-dialect', 'SQLite', '-sql',
        `SELECT CVEGEO AS municipio_id, CVE_ENT AS estado_id, NOMGEO AS nombre, ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_SimplifyPreserveTopology(geometry, 100)), 3)) AS geometry FROM "00mun" WHERE CVE_ENT = '${e}' ORDER BY CVEGEO`,
        '-t_srs', 'EPSG:4326', '-nlt', 'MULTIPOLYGON', '-lco', 'RFC7946=YES', '-lco', 'COORDINATE_PRECISION=5', '-lco', 'WRITE_NAME=NO']);
      const fc = JSON.parse(fs.readFileSync(t, 'utf8'));
      fc.fuente = 'INEGI, Marco Geoestadístico 2025';
      fc.licencia = 'INEGI Libre Uso (https://www.inegi.org.mx/inegi/terminos.html)';
      fc.atribucion = 'Fuente: INEGI, Marco Geoestadístico Integrado, Encuesta Intercensal 2025.';
      fc.aviso_transformacion = 'Información transformada por SIMAC (recorte, simplificación y cambio de formato). ';
      for (const f of fc.features) f.geometry = aMultiPoligono(f.geometry).geometria;
      const texto = JSON.stringify(fc) + '\n';
      fs.writeFileSync(path.join(salida, `${e}.geojson`), texto);
      resumen.push({ estado: e, municipios: fc.features.length, bytes: Buffer.byteLength(texto) });
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log(JSON.stringify({ gdal: versionGdal(), salida, estados: resumen.length, municipios: resumen.reduce((s, r) => s + r.municipios, 0), bytes: resumen.reduce((s, r) => s + r.bytes, 0) }, null, 2));
}

if (require.main === module) principal();

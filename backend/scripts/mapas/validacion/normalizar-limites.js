#!/usr/bin/env node
/**
 * T1.2 · Normaliza los GeoJSON de límites que produce ogr2ogr: todas las geometrías quedan como MultiPolygon.
 *
 * Motivo: al redondear a 5 decimales, GDAL puede convertir un municipio en GeometryCollection (polígono + línea
 * degenerada) o dejarlo como Polygon. Aquí se conservan solo las partes poligonales y se envuelven en MultiPolygon.
 * No cambia coordenadas. Resultado determinista. Sin dependencias.
 *
 * Uso: node normalizar-limites.js <carpeta_entrada> <carpeta_salida>
 */
'use strict';
const fs = require('fs');
const path = require('path');

function aMultiPoligono(g) {
  if (!g) return { geometria: g, cambio: null };
  if (g.type === 'MultiPolygon') return { geometria: g, cambio: null };
  if (g.type === 'Polygon') return { geometria: { type: 'MultiPolygon', coordinates: [g.coordinates] }, cambio: 'Polygon->MultiPolygon' };
  if (g.type === 'GeometryCollection') {
    const partes = [], descartadas = [];
    for (const h of g.geometries) {
      if (h.type === 'Polygon') partes.push(h.coordinates);
      else if (h.type === 'MultiPolygon') partes.push(...h.coordinates);
      else descartadas.push(h.type);
    }
    return { geometria: { type: 'MultiPolygon', coordinates: partes }, cambio: `GeometryCollection->MultiPolygon (descartadas: ${descartadas.join('+') || 'ninguna'})` };
  }
  throw new Error(`Tipo de geometría no esperado: ${g.type}`);
}

function principal(entrada, salida) {
  fs.mkdirSync(salida, { recursive: true });
  const cambios = [];
  for (const nombre of fs.readdirSync(entrada).filter((f) => f.endsWith('.geojson')).sort()) {
    const fc = JSON.parse(fs.readFileSync(path.join(entrada, nombre), 'utf8'));
    for (const f of fc.features) {
      const { geometria, cambio } = aMultiPoligono(f.geometry);
      if (cambio) cambios.push({ archivo: nombre, municipio_id: f.properties.municipio_id, cambio });
      f.geometry = geometria;
    }
    fs.writeFileSync(path.join(salida, nombre), JSON.stringify(fc) + '\n');
  }
  return { cambios };
}

if (require.main === module) {
  const [e, s] = process.argv.slice(2);
  if (!e || !s) { console.error('Uso: node normalizar-limites.js <carpeta_entrada> <carpeta_salida>'); process.exit(2); }
  console.log(JSON.stringify(principal(e, s), null, 2));
}
module.exports = { aMultiPoligono };

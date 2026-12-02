'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const destino = path.resolve('backend/data/mapas/fuentes_inegi');
fs.mkdirSync(destino, { recursive: true });

const zipMg = path.resolve('marco_geoestadistico_2025.zip');
const zipRnc = path.resolve('red_nacional_caminos_2025.zip');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'simac-prep-'));

try {
  console.log('1. Extrayendo MG_Integrado_Encuesta_Intercensal_2025.zip...');
  spawnSync('tar', ['-xf', zipMg, '-C', tmp, 'MG_Integrado_Encuesta_Intercensal_2025.zip']);

  const zipInt = path.join(tmp, 'MG_Integrado_Encuesta_Intercensal_2025.zip');
  console.log('2. Descomprimiendo capas 00mun, 00l, 00lpr...');
  const archivos = [
    'conjunto_de_datos/00mun.shp', 'conjunto_de_datos/00mun.shx', 'conjunto_de_datos/00mun.dbf', 'conjunto_de_datos/00mun.prj', 'conjunto_de_datos/00mun.cpg',
    'conjunto_de_datos/00l.shp', 'conjunto_de_datos/00l.shx', 'conjunto_de_datos/00l.dbf', 'conjunto_de_datos/00l.prj', 'conjunto_de_datos/00l.cpg',
    'conjunto_de_datos/00lpr.shp', 'conjunto_de_datos/00lpr.shx', 'conjunto_de_datos/00lpr.dbf', 'conjunto_de_datos/00lpr.prj', 'conjunto_de_datos/00lpr.cpg'
  ];
  spawnSync('tar', ['-xf', zipInt, '-C', tmp, ...archivos]);

  const conj = path.join(tmp, 'conjunto_de_datos');
  for (const f of fs.readdirSync(conj)) {
    fs.copyFileSync(path.join(conj, f), path.join(destino, f));
  }

  console.log('3. Extrayendo rnc2025.gpkg...');
  spawnSync('tar', ['-xf', zipRnc, '-C', tmp, 'conjunto_de_datos/rnc2025.gpkg']);
  fs.copyFileSync(path.join(tmp, 'conjunto_de_datos', 'rnc2025.gpkg'), path.join(destino, 'rnc2025.gpkg'));

  console.log('Archivos preparados con éxito en', destino);
  for (const f of fs.readdirSync(destino)) {
    console.log(' -', f, ':', (fs.statSync(path.join(destino, f)).size / 1024 / 1024).toFixed(1), 'MB');
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

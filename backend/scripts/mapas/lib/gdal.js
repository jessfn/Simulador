'use strict';
// Llamadas a ogr2ogr (GDAL) para los scripts de construcción. GDAL es una herramienta externa, no una dependencia de la
// aplicación. Se busca en GDAL_BIN o en el PATH.
const { spawnSync } = require('child_process');
const path = require('path');

function binario(nombre) {
  const dir = process.env.GDAL_BIN;
  return dir ? path.join(dir, process.platform === 'win32' ? `${nombre}.exe` : nombre) : nombre;
}

function ejecutar(nombre, args) {
  const r = spawnSync(binario(nombre), args, { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.error) throw new Error(`No se pudo ejecutar ${nombre}: ${r.error.message}. Instala GDAL o define GDAL_BIN.`);
  const avisos = (r.stderr || '').split(/\r?\n/).filter((l) => l.trim() && !/^Warning 1: A geometry of type/.test(l));
  if (r.status !== 0) throw new Error(`${nombre} falló (${r.status}):\n${avisos.join('\n')}`);
  return { salida: r.stdout, avisos };
}

const ogr2ogr = (args) => ejecutar('ogr2ogr', args);
function versionGdal() {
  try { return ejecutar('ogrinfo', ['--version']).salida.trim(); } catch { return null; }
}

module.exports = { ogr2ogr, versionGdal };

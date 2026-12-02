const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json') });

// Sustituye el módulo antes de importarlo para que la prueba ni siquiera cree un pool.
const database = require.resolve('../src/config/database');
require.cache[database] = {
  id: database,
  filename: database,
  loaded: true,
  exports: { query: () => assert.fail('La prueba no puede consultar PostgreSQL') },
};

const {
  armarManifiesto, leerCatalogo, limpiarCacheZonas, municipiosAutorizados, paqueteAutorizado,
} = require('../src/services/mapasFrijol');

const m1 = { municipio_id: '11001', estado_id: '11', municipio: 'Municipio A', estado: 'Estado A' };
const m2 = { municipio_id: '11002', estado_id: '11', municipio: 'Municipio B', estado: 'Estado A' };
const ajeno = { municipio_id: '14001', estado_id: '14', municipio: 'Municipio C', estado: 'Estado B' };

function paquete(municipio, version = '1') {
  const id = municipio.municipio_id + '-ref-r1';
  return {
    id, municipio_id: municipio.municipio_id, estado_id: municipio.estado_id,
    capa: 'ref', banda: 'r1', version, indice_sha256: 'a'.repeat(64),
    bytes: 100, bloques: 1, bbox: [-101, 20, -100, 21],
    fecha_cartografia: '2025-12', atribucion: ['INEGI'], carpeta: id,
  };
}

function catalogo(...entradas) {
  return { v: 1, generado_en: '2026-11-26T00:00:00Z', paquetes: Object.fromEntries(entradas.map(p => [p.id, p])) };
}

function temporal(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'simac-mapas-servicio-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, 'catalogo.json');
}

test('zonas expandidas: deduplica, parametriza y separa la caché por técnico durante 60 s', async (t) => {
  limpiarCacheZonas();
  t.after(limpiarCacheZonas);
  let ahora = 1000;
  t.mock.method(Date, 'now', () => ahora);
  const consulta = t.mock.fn(async (sql, [usuario]) => {
    assert.match(sql, /WHERE z\.usuario_id = \$1/);
    assert.match(sql, /z\.municipio_id IS NULL OR gm\.municipio_id = z\.municipio_id/);
    return { rows: usuario === 1 ? [m1, m1, m2] : usuario === 2 ? [ajeno] : [] };
  });
  assert.deepEqual(await municipiosAutorizados(1, consulta), [m1, m2]);
  assert.deepEqual(await municipiosAutorizados(2, consulta), [ajeno]);
  assert.deepEqual(await municipiosAutorizados(3, consulta), []);
  ahora += 59_999;
  assert.deepEqual(await municipiosAutorizados(1, consulta), [m1, m2]);
  assert.deepEqual(await municipiosAutorizados(3, consulta), []);
  assert.equal(consulta.mock.callCount(), 3);
  ahora += 1;
  await municipiosAutorizados(1, consulta);
  assert.equal(consulta.mock.callCount(), 4);
});

test('una asignación sin municipio concordante se descarta y se registra sin datos personales', async (t) => {
  limpiarCacheZonas();
  t.after(limpiarCacheZonas);
  const aviso = t.mock.method(console, 'warn', () => {});
  const incoherente = { municipio_id: null, estado_id: null, municipio: null, estado: null };
  const consulta = async () => ({ rows: [m1, incoherente] });
  assert.deepEqual(await municipiosAutorizados(1, consulta), [m1]);
  assert.equal(aviso.mock.callCount(), 1);
  assert.match(aviso.mock.calls[0].arguments[0], /asignaciones incoherentes/);
});

test('un catálogo inexistente o inválido deja el manifiesto sin paquetes', (t) => {
  const archivo = temporal(t);
  const dir = path.dirname(archivo);
  assert.equal(leerCatalogo(dir), null);
  for (const paquetes of [null, [], { roto: null }]) {
    fs.writeFileSync(archivo, JSON.stringify({ ...catalogo(), paquetes }));
    assert.equal(leerCatalogo(dir), null);
  }
  fs.writeFileSync(archivo, '{');
  assert.equal(leerCatalogo(dir), null);
  const manifiesto = armarManifiesto(1, [m1], leerCatalogo(dir));
  assert.deepEqual(manifiesto.municipios, [{ ...m1, paquetes: [] }]);
  assert.equal(manifiesto.catalogo_generado_en, null);
});

test('un cambio de catálogo se recarga y el manifiesto solo ofrece paquetes autorizados', (t) => {
  const archivo = temporal(t);
  const dir = path.dirname(archivo);
  const original = paquete(m1);
  const externo = paquete(ajeno);
  fs.writeFileSync(archivo, JSON.stringify(catalogo(original, externo)));
  fs.utimesSync(archivo, 100, 100);
  const primero = leerCatalogo(dir);
  assert.strictEqual(leerCatalogo(dir), primero);
  assert.deepEqual(paqueteAutorizado(original.id, [m1], primero), original);
  assert.equal(paqueteAutorizado(externo.id, [m1], primero), null);

  const nuevo = paquete(m1, '2');
  fs.writeFileSync(archivo, JSON.stringify(catalogo(nuevo, externo)));
  fs.utimesSync(archivo, 200, 200);
  const manifiesto = armarManifiesto(1, [m1, m2], leerCatalogo(dir));
  const { carpeta, ...publico } = nuevo;
  assert.deepEqual(manifiesto.municipios, [{ ...m1, paquetes: [publico] }, { ...m2, paquetes: [] }]);
  assert.equal(manifiesto.estados.length, 1);
  assert.equal(manifiesto.estados[0].estado_id, '11');
  assert.deepEqual(armarManifiesto(3, [], primero).municipios, []);
});

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const { test } = require('node:test');
const express = require('express');

require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json') });

function sustituir(modulo, exports) {
  const id = require.resolve(modulo);
  require.cache[id] = { id, filename: id, loaded: true, exports };
}

test('las descargas registran bytes completos o parciales y el límite se aplica por técnico', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'simac-mapas-http-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const archivo = path.join(dir, 'datos.bin');
  fs.writeFileSync(archivo, '0123456789');
  const continuar = (_req, _res, next) => next();
  sustituir('../src/middleware/auth', {
    authMiddleware(req, _res, next) {
      req.user = { userId: Number(req.get('X-Tecnico')), nombre: 'Nombre ficticio' };
      next();
    },
    requiereCapturista: continuar,
  });
  sustituir('../src/middleware/programa', { requierePrograma: () => continuar });
  sustituir('../src/services/mapasFrijol', {
    municipiosAutorizados: async () => [],
    leerCatalogo: () => null,
    paqueteAutorizado: () => ({ id: '11035-ref-r1' }),
    rutaArchivoPaquete: () => archivo,
  });
  process.env.MAPAS_LIMITE_MAX = '4';
  const app = express();
  app.use('/mapas', require('../src/routes/frijol-mapas').default);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => server.close(e => e ? reject(e) : resolve())));

  const log = t.mock.method(console, 'log', () => {});
  const url = 'http://127.0.0.1:' + server.address().port + '/mapas/paquetes/11035-ref-r1/datos';
  async function pedir(tecnico, range, method = 'GET') {
    const headers = { 'X-Tecnico': String(tecnico) };
    if (range) headers.Range = range;
    const res = await fetch(url, { method, headers });
    return { estado: res.status, cuerpo: await res.text() };
  }
  assert.deepEqual(await pedir(1), { estado: 200, cuerpo: '0123456789' });
  assert.deepEqual(await pedir(1, 'bytes=2-4'), { estado: 206, cuerpo: '234' });
  assert.equal((await pedir(1, 'bytes=20-21')).estado, 416);
  assert.equal((await pedir(1, undefined, 'HEAD')).estado, 200);
  assert.equal((await pedir(1)).estado, 429);
  assert.equal((await pedir(2, 'bytes=9-9')).estado, 206);
  assert.deepEqual(log.mock.calls.map(call => call.arguments[0]), [
    '[mapas] usuario=1 datos 11035-ref-r1 bytes=10',
    '[mapas] usuario=1 datos 11035-ref-r1 bytes=3',
    '[mapas] usuario=2 datos 11035-ref-r1 bytes=1',
  ]);
});

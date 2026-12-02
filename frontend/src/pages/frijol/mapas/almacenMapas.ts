import type { AccesoLocal, BloqueLocal, EstadoActivo, IndicePaquete, PaqueteLocal, RefLocal } from './tipos';

// Base IndexedDB de los mapas sin conexión, SEPARADA de "simac-frijol" (borradores y caché de catálogos).
// Solo guarda cartografía pública del INEGI y metadatos. El único dato de persona es el número de usuario en "accesos".
// Diseño §4.8. Mismo patrón que pages/frijol/almacen.ts, que no se modifica.
export const BD_MAPAS = 'simac-frijol-mapas';
const VERSION = 1;
const PAQUETES = 'paquetes', INDICES = 'indices', BLOQUES = 'bloques', REFS = 'refs', ACCESOS = 'accesos', CAPAS = 'capas', META = 'meta';

export interface IndiceGuardado { paquete: string; sha: string; indice: IndicePaquete; bytes?: number }
export interface CapaLimites { estado_id: string; geojson: GeoJSON.FeatureCollection; bytes: number; guardado_en: string }

let abierta: Promise<IDBDatabase> | null = null;

export function abrirMapas(): Promise<IDBDatabase> {
  if (abierta) return abierta;
  abierta = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('SIN_INDEXEDDB')); return; }
    const req = indexedDB.open(BD_MAPAS, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PAQUETES)) db.createObjectStore(PAQUETES, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(INDICES)) db.createObjectStore(INDICES, { keyPath: ['paquete', 'sha'] }).createIndex('paquete', 'paquete');
      if (!db.objectStoreNames.contains(BLOQUES)) db.createObjectStore(BLOQUES, { keyPath: 'k' });
      if (!db.objectStoreNames.contains(REFS)) {
        const s = db.createObjectStore(REFS, { keyPath: ['k', 'paquete', 'sha'] });
        s.createIndex('k', 'k');
        s.createIndex('version', ['paquete', 'sha']);
        s.createIndex('paquete', 'paquete');
      }
      if (!db.objectStoreNames.contains(ACCESOS)) {
        const s = db.createObjectStore(ACCESOS, { keyPath: ['usuario', 'paquete'] });
        s.createIndex('usuario', 'usuario');
        s.createIndex('paquete', 'paquete');
      }
      if (!db.objectStoreNames.contains(CAPAS)) db.createObjectStore(CAPAS, { keyPath: 'estado_id' });
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META);
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); abierta = null; };
      resolve(db);
    };
    req.onerror = () => { abierta = null; reject(req.error); };
  });
  return abierta;
}

/** Promesa de una petición de IndexedDB. Dentro de una transacción solo se espera a otras peticiones (nunca a la red). */
export function pedir<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
}

/** Ejecuta fn dentro de una transacción y resuelve cuando la transacción se confirma (o la rechaza si falla). */
export async function transaccion<T>(almacenes: string[], modo: IDBTransactionMode, fn: (t: IDBTransaction) => Promise<T>): Promise<T> {
  const db = await abrirMapas();
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(almacenes, modo);
    let resultado: T;
    let fallo: unknown = null;
    t.oncomplete = () => resolve(resultado);
    t.onabort = () => reject(fallo || t.error || new Error('Transacción cancelada'));
    t.onerror = () => { fallo = fallo || t.error; };
    fn(t).then((r) => { resultado = r; }, (e) => { fallo = e; try { t.abort(); } catch { /* ya terminó */ } });
  });
}

// ── Paquetes e índices ──────────────────────────────────────────────────────────────────────────────────────────
export const leerPaquetes = (): Promise<PaqueteLocal[]> => transaccion([PAQUETES], 'readonly', (t) => pedir(t.objectStore(PAQUETES).getAll() as IDBRequest<PaqueteLocal[]>));
export const leerPaquete = (id: string): Promise<PaqueteLocal | null> => transaccion([PAQUETES], 'readonly', async (t) => ((await pedir(t.objectStore(PAQUETES).get(id))) as PaqueteLocal | undefined) ?? null);
export const guardarPaquete = (p: PaqueteLocal): Promise<void> => transaccion([PAQUETES], 'readwrite', async (t) => { await pedir(t.objectStore(PAQUETES).put({ ...p, actualizado_en: new Date().toISOString() })); });

/** Aplica una verificación solo a la copia que se inspeccionó. */
export function guardarEstadoActivo(paquete: PaqueteLocal, estado: EstadoActivo, signal?: AbortSignal): Promise<boolean> {
  return transaccion([PAQUETES], 'readwrite', async t => {
    const store = t.objectStore(PAQUETES);
    const actual = await pedir(store.get(paquete.id) as IDBRequest<PaqueteLocal | undefined>);
    signal?.throwIfAborted();
    if (!actual?.activo || actual.activo.sha !== paquete.activo?.sha ||
        actual.actualizado_en !== paquete.actualizado_en || actual.activo.estado === estado) return false;
    await pedir(store.put({ ...actual, activo: { ...actual.activo, estado }, actualizado_en: new Date().toISOString() }));
    signal?.throwIfAborted();
    return true;
  });
}

export const guardarIndice = (i: IndiceGuardado): Promise<void> => transaccion([INDICES], 'readwrite', async (t) => { await pedir(t.objectStore(INDICES).put(i)); });
export const leerIndice = (paquete: string, sha: string): Promise<IndicePaquete | null> =>
  transaccion([INDICES], 'readonly', async (t) => ((await pedir(t.objectStore(INDICES).get([paquete, sha]))) as IndiceGuardado | undefined)?.indice ?? null);

export const bytesIndicesGuardados = (): Promise<number> =>
  transaccion([INDICES], 'readonly', async t => {
    const indices = await pedir(t.objectStore(INDICES).getAll() as IDBRequest<IndiceGuardado[]>);
    const encoder = new TextEncoder();
    return indices.reduce((bytes, i) => bytes + (i.bytes ?? encoder.encode(JSON.stringify(i.indice)).byteLength), 0);
  });

// ── Bloques y referencias ───────────────────────────────────────────────────────────────────────────────────────
export const claveBloque = (i: string, h: string): string => `${i}|${h}`;

/** Guarda un bloque verificado y su referencia en UNA transacción: si algo falla no queda ninguno de los dos. */
export const guardarBloque = (b: BloqueLocal, ref: RefLocal & { l: number }): Promise<void> =>
  transaccion([BLOQUES, REFS], 'readwrite', async (t) => {
    await pedir(t.objectStore(BLOQUES).put(b));
    await pedir(t.objectStore(REFS).put(ref));
  });

/** Agrega la referencia de una versión a bloques que ya están en el dispositivo (sin volver a descargarlos). */
export const referenciarPresentes = (refs: Array<RefLocal & { l: number }>): Promise<void> =>
  transaccion([BLOQUES, REFS], 'readwrite', async (t) => {
    for (const r of refs) {
      const existe = await pedir(t.objectStore(BLOQUES).getKey(r.k));
      if (existe === undefined) throw new Error(`Falta el bloque ${r.k}`);
      await pedir(t.objectStore(REFS).put(r));
    }
  });

/** Claves de bloque presentes en el dispositivo, de una lista. */
export const bloquesPresentes = (claves: string[]): Promise<Set<string>> =>
  transaccion([BLOQUES], 'readonly', async (t) => {
    const s = t.objectStore(BLOQUES); const r = new Set<string>();
    for (const k of claves) if ((await pedir(s.getKey(k))) !== undefined) r.add(k);
    return r;
  });

export const leerBloqueCrudo = (k: string): Promise<BloqueLocal | null> =>
  transaccion([BLOQUES], 'readonly', async (t) => ((await pedir(t.objectStore(BLOQUES).get(k))) as BloqueLocal | undefined) ?? null);

export type RefConTamano = RefLocal & { l: number };
export const leerRefs = (): Promise<RefConTamano[]> => transaccion([REFS], 'readonly', (t) => pedir(t.objectStore(REFS).getAll() as IDBRequest<RefConTamano[]>));

/** Borra las referencias indicadas y los bloques que quedaron sin ninguna referencia. Debe correr dentro de `t`. */
async function borrarRefsYHuerfanos(t: IDBTransaction, refs: RefLocal[]): Promise<number> {
  const sRefs = t.objectStore(REFS), sBloques = t.objectStore(BLOQUES);
  for (const r of refs) await pedir(sRefs.delete([r.k, r.paquete, r.sha]));
  let borrados = 0;
  for (const k of new Set(refs.map((r) => r.k))) {
    const quedan = await pedir(sRefs.index('k').count(k));
    if (quedan === 0) { await pedir(sBloques.delete(k)); borrados++; }
  }
  return borrados;
}

async function refsDeVersion(t: IDBTransaction, paquete: string, sha: string): Promise<RefLocal[]> {
  return pedir(t.objectStore(REFS).index('version').getAll([paquete, sha]) as IDBRequest<RefLocal[]>);
}

/**
 * Activa la versión pendiente de un paquete en UNA transacción: la nueva pasa a activa, se retiran las referencias de la
 * anterior y se borran los bloques que ningún paquete usa. Antes de esto la versión anterior sigue completa (R6.3).
 */
export const activarVersion = (id: string, nuevo: PaqueteLocal['activo']): Promise<number> =>
  transaccion([PAQUETES, REFS, BLOQUES, INDICES], 'readwrite', async (t) => {
    const p = (await pedir(t.objectStore(PAQUETES).get(id))) as PaqueteLocal | undefined;
    if (!p || !nuevo) throw new Error('Paquete inexistente');
    const anterior = p.activo && p.activo.sha !== nuevo.sha ? p.activo.sha : null;
    const ahora = new Date().toISOString();
    await pedir(t.objectStore(PAQUETES).put({ ...p, activo: nuevo, pendiente: null, descargado_en: ahora, actualizado_en: ahora }));
    if (!anterior) return 0;
    const borrados = await borrarRefsYHuerfanos(t, await refsDeVersion(t, id, anterior));
    await pedir(t.objectStore(INDICES).delete([id, anterior]));
    return borrados;
  });

/** Descarta la versión pendiente (actualización o primera descarga incompleta). Nunca toca la versión activa. */
export const descartarPendiente = (id: string): Promise<void> =>
  transaccion([PAQUETES, REFS, BLOQUES, INDICES, ACCESOS], 'readwrite', async (t) => {
    const p = (await pedir(t.objectStore(PAQUETES).get(id))) as PaqueteLocal | undefined;
    if (!p || !p.pendiente) return;
    const sha = p.pendiente.sha;
    if (!p.activo || p.activo.sha !== sha) {
      await borrarRefsYHuerfanos(t, await refsDeVersion(t, id, sha));
      await pedir(t.objectStore(INDICES).delete([id, sha]));
    }
    if (p.activo) await pedir(t.objectStore(PAQUETES).put({ ...p, pendiente: null, actualizado_en: new Date().toISOString() }));
    else {
      await pedir(t.objectStore(PAQUETES).delete(id));
      const accesos = (await pedir(t.objectStore(ACCESOS).index('paquete').getAll(id))) as AccesoLocal[];
      for (const a of accesos) await pedir(t.objectStore(ACCESOS).delete([a.usuario, a.paquete]));
    }
  });

/**
 * Elimina un paquete del dispositivo: sus referencias, los bloques que ningún otro paquete usa, sus índices y accesos.
 * Se niega si algún usuario distinto de `usuarioActual` tiene acceso vigente (Etapa 1, Diseño §5.7).
 */
export const eliminarPaqueteLocal = (id: string, usuarioActual: number): Promise<number> =>
  transaccion([PAQUETES, REFS, BLOQUES, INDICES, ACCESOS], 'readwrite', async (t) => {
    const accesos = (await pedir(t.objectStore(ACCESOS).index('paquete').getAll(id))) as AccesoLocal[];
    if (accesos.some((a) => a.estado === 'vigente' && a.usuario !== usuarioActual)) throw new Error('COMPARTIDO');
    return borrarPaquete(t, id, accesos);
  });

async function borrarPaquete(t: IDBTransaction, id: string, accesos: AccesoLocal[]): Promise<number> {
  const refs = await pedir(t.objectStore(REFS).index('paquete').getAll(id) as IDBRequest<RefLocal[]>);
  const borrados = await borrarRefsYHuerfanos(t, refs);
  const indices = await pedir(t.objectStore(INDICES).index('paquete').getAllKeys(id));
  for (const k of indices) await pedir(t.objectStore(INDICES).delete(k));
  for (const a of accesos) await pedir(t.objectStore(ACCESOS).delete([a.usuario, a.paquete]));
  await pedir(t.objectStore(PAQUETES).delete(id));
  return borrados;
}

export interface ResumenMapasDispositivo {
  propios: PaqueteLocal[];
  compartidos: Record<string, number>;
  bytesOtros: number;
  bytesSinAcceso: number;
  cantidadSinAcceso: number;
}

/** Los paquetes ajenos se exponen solo como un total de bytes, sin sus metadatos. */
export function resumirMapasDispositivo(usuario: number): Promise<ResumenMapasDispositivo> {
  return transaccion([ACCESOS, PAQUETES, REFS], 'readonly', async t => {
    const [accesos, paquetes, refs] = await Promise.all([
      pedir(t.objectStore(ACCESOS).getAll() as IDBRequest<AccesoLocal[]>),
      pedir(t.objectStore(PAQUETES).getAll() as IDBRequest<PaqueteLocal[]>),
      pedir(t.objectStore(REFS).getAll() as IDBRequest<RefConTamano[]>),
    ]);
    const mios = new Set(accesos.filter(a => a.usuario === usuario && a.estado === 'vigente').map(a => a.paquete));
    const otros = new Set(accesos.filter(a => a.usuario !== usuario && a.estado === 'vigente').map(a => a.paquete));
    const sinAcceso = new Set(paquetes.filter(p => !mios.has(p.id) && !otros.has(p.id) && p.pendiente?.estado !== 'descargando').map(p => p.id));
    const clavesMias = new Set(refs.filter(r => mios.has(r.paquete)).map(r => r.k));
    const clavesOtros = new Set(refs.filter(r => otros.has(r.paquete)).map(r => r.k));
    const porBloque = new Map(refs.map(r => [r.k, r.l]));
    const porCompartido = new Map([...mios].filter(id => otros.has(id)).map(id => [id, new Set<string>()]));
    const clavesSinAcceso = new Set<string>();
    for (const r of refs) {
      porCompartido.get(r.paquete)?.add(r.k);
      if (sinAcceso.has(r.paquete) && !clavesMias.has(r.k) && !clavesOtros.has(r.k)) clavesSinAcceso.add(r.k);
    }
    const sumar = (claves: Iterable<string>) => [...claves].reduce((total, k) => total + (porBloque.get(k) ?? 0), 0);
    return {
      propios: paquetes.filter(p => mios.has(p.id)),
      compartidos: Object.fromEntries([...porCompartido].map(([id, claves]) => [id, sumar(claves)])),
      bytesOtros: sumar([...clavesOtros].filter(k => !clavesMias.has(k))),
      bytesSinAcceso: sumar(clavesSinAcceso),
      cantidadSinAcceso: sinAcceso.size,
    };
  });
}

/** Revalida todos los accesos dentro de la transacción que ejecuta la limpieza. */
export function eliminarMapasSinAcceso(signal: AbortSignal): Promise<number> {
  return transaccion([PAQUETES, REFS, BLOQUES, INDICES, ACCESOS], 'readwrite', async t => {
    const [accesos, paquetes] = await Promise.all([
      pedir(t.objectStore(ACCESOS).getAll() as IDBRequest<AccesoLocal[]>),
      pedir(t.objectStore(PAQUETES).getAll() as IDBRequest<PaqueteLocal[]>),
    ]);
    const vigentes = new Set(accesos.filter(a => a.estado === 'vigente').map(a => a.paquete));
    let eliminados = 0;
    for (const p of paquetes) {
      signal.throwIfAborted();
      if (vigentes.has(p.id) || p.pendiente?.estado === 'descargando') continue;
      await borrarPaquete(t, p.id, accesos.filter(a => a.paquete === p.id));
      eliminados++;
    }
    signal.throwIfAborted();
    return eliminados;
  });
}

// ── Accesos ─────────────────────────────────────────────────────────────────────────────────────────────────────
export const leerAccesos = (): Promise<AccesoLocal[]> => transaccion([ACCESOS], 'readonly', (t) => pedir(t.objectStore(ACCESOS).getAll() as IDBRequest<AccesoLocal[]>));
export const accesosDe = (usuario: number): Promise<AccesoLocal[]> =>
  transaccion([ACCESOS], 'readonly', (t) => pedir(t.objectStore(ACCESOS).index('usuario').getAll(usuario) as IDBRequest<AccesoLocal[]>));
export const guardarAccesos = (lista: AccesoLocal[]): Promise<void> =>
  transaccion([ACCESOS], 'readwrite', async (t) => { for (const a of lista) await pedir(t.objectStore(ACCESOS).put(a)); });

// ── Capas (límites municipales por estado) y meta ───────────────────────────────────────────────────────────────
export const guardarCapa = (c: CapaLimites): Promise<void> => transaccion([CAPAS], 'readwrite', async (t) => { await pedir(t.objectStore(CAPAS).put(c)); });
export const leerCapa = (estadoId: string): Promise<CapaLimites | null> =>
  transaccion([CAPAS], 'readonly', async (t) => ((await pedir(t.objectStore(CAPAS).get(estadoId))) as CapaLimites | undefined) ?? null);
export const clavesCapas = (): Promise<string[]> => transaccion([CAPAS], 'readonly', async (t) => (await pedir(t.objectStore(CAPAS).getAllKeys())).map(String));
export const borrarCapa = (estadoId: string): Promise<void> => transaccion([CAPAS], 'readwrite', async (t) => { await pedir(t.objectStore(CAPAS).delete(estadoId)); });

export const guardarMeta = <T>(clave: string, valor: T): Promise<void> => transaccion([META], 'readwrite', async (t) => { await pedir(t.objectStore(META).put(valor, clave)); });
export const leerMeta = <T>(clave: string): Promise<T | null> => transaccion([META], 'readonly', async (t) => ((await pedir(t.objectStore(META).get(clave))) as T | undefined) ?? null);

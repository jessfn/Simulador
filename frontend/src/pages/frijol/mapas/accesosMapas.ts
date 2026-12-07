import { api } from '../../../services/api';
import { leerMeta, pedir, transaccion } from './almacenMapas';
import { avisarCambioMapas, identidadActual, registrarDescarga } from './contextoMapas';
import type { AccesoLocal, Manifiesto, PaqueteLocal } from './tipos';

const DIA_MS = 24 * 60 * 60 * 1000;
const claveManifiesto = (usuario: number) => `manifiesto:${usuario}`;
const claveRevision = (usuario: number) => `conciliacion-mapas:${usuario}`;

export interface RevisionMapas {
  manifiesto: Manifiesto | null;
  revocados: number;
  fecha: number;
}

const enCurso = new Map<number, Promise<RevisionMapas | null>>();

export async function leerManifiestoLocal(usuario: number): Promise<Manifiesto | null> {
  const copia = await leerMeta<Manifiesto>(claveManifiesto(usuario));
  return copia?.usuario_id === usuario ? copia : null;
}

async function guardarRevision(usuario: number, manifiesto: Manifiesto | null, signal: AbortSignal): Promise<RevisionMapas> {
  const comprobarContexto = () => {
    signal.throwIfAborted();
    if (!navigator.onLine || identidadActual()?.userId !== usuario) throw new DOMException('La conciliación se canceló.', 'AbortError');
  };
  return transaccion(['accesos', 'paquetes', 'meta'], 'readwrite', async t => {
    const accesosStore = t.objectStore('accesos');
    const [accesos, paquetes] = await Promise.all([
      pedir(accesosStore.index('usuario').getAll(usuario) as IDBRequest<AccesoLocal[]>),
      pedir(t.objectStore('paquetes').getAll() as IDBRequest<PaqueteLocal[]>),
    ]);
    comprobarContexto();
    const permitidos = new Set(manifiesto?.municipios.map(m => m.municipio_id));
    const versiones = new Map(manifiesto?.municipios.flatMap(m => m.paquetes.map(p => [p.id, p.indice_sha256] as const)));
    const previos = new Map(accesos.map(a => [a.paquete, a]));
    const locales = new Map(paquetes.map(p => [p.id, p]));
    const fecha = Date.now();
    const verificado_en = new Date(fecha).toISOString();
    let revocados = 0;
    let cambios = 0;
    for (const acceso of accesos) {
      if (acceso.estado === 'vigente' && !permitidos.has(locales.get(acceso.paquete)?.municipio_id ?? '')) {
        await pedir(accesosStore.put({ ...acceso, estado: 'revocado', verificado_en }));
        revocados++;
        cambios++;
      }
    }
    for (const paquete of paquetes) {
      if (previos.get(paquete.id)?.estado === 'quitado' || previos.get(paquete.id)?.estado === 'vigente' ||
          !permitidos.has(paquete.municipio_id) || paquete.activo?.estado !== 'completo' ||
          versiones.get(paquete.id) !== paquete.activo.sha) continue;
      await pedir(accesosStore.put({ usuario, paquete: paquete.id, estado: 'vigente', verificado_en } satisfies AccesoLocal));
      cambios++;
    }
    comprobarContexto();
    const meta = t.objectStore('meta');
    const revision: RevisionMapas = { manifiesto, revocados, fecha };
    await pedir(meta.put(manifiesto, claveManifiesto(usuario)));
    await pedir(meta.put({ fecha, revocados }, claveRevision(usuario)));
    comprobarContexto();
    return { revision, cambios };
  }).then(({ revision, cambios }) => {
    if (cambios > 0) avisarCambioMapas();
    return revision;
  });
}

export function conciliarMapas(usuario: number, solicitar = api.frijol.mapas.manifiesto): Promise<RevisionMapas | null> {
  if (!navigator.onLine || identidadActual()?.userId !== usuario) return Promise.resolve(null);
  const pendiente = enCurso.get(usuario);
  if (pendiente) return pendiente;
  const control = new AbortController();
  const cancelar = () => control.abort();
  const quitarRegistro = registrarDescarga(control);
  window.addEventListener('offline', cancelar);
  const actualizar = async () => {
    control.signal.throwIfAborted();
    const previa = await leerMeta<Pick<RevisionMapas, 'fecha' | 'revocados'>>(claveRevision(usuario));
    const transcurrido = previa ? Date.now() - previa.fecha : DIA_MS;
    if (previa && transcurrido >= 0 && transcurrido < DIA_MS) {
      const manifiesto = await leerManifiestoLocal(usuario);
      control.signal.throwIfAborted();
      return { ...previa, manifiesto };
    }
    let manifiesto: Manifiesto | null;
    try {
      manifiesto = await solicitar(control.signal);
      if (manifiesto.usuario_id !== usuario) throw new Error('El manifiesto no corresponde al técnico actual.');
    } catch (error) {
      if (!(error && typeof error === 'object' && 'status' in error && error.status === 403 &&
          'codigo' in error && error.codigo === 'SIN_PROGRAMA')) throw error;
      manifiesto = null;
    }
    control.signal.throwIfAborted();
    if (!navigator.onLine || identidadActual()?.userId !== usuario) return null;
    return guardarRevision(usuario, manifiesto, control.signal);
  };
  const consulta = navigator.locks
    ? navigator.locks.request(claveRevision(usuario), { signal: control.signal }, actualizar)
    : actualizar();
  const revision = consulta.finally(() => {
    enCurso.delete(usuario);
    quitarRegistro();
    window.removeEventListener('offline', cancelar);
  });
  enCurso.set(usuario, revision);
  return revision;
}

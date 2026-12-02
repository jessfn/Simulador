import {
  activarVersion, bloquesPresentes, claveBloque, descartarPendiente, guardarBloque,
  guardarIndice, guardarPaquete, leerBloqueCrudo, leerIndice, leerPaquete, leerPaquetes, referenciarPresentes,
} from './almacenMapas';
import { estimarNavegador, revisarLimites, usoMapas, valoresEspacio } from './espacioMapas';
import { sha256 } from './formatoBloque';
import type {
  BloqueIndice, ConfiguracionMapas, IndicePaquete, MunicipioManifiesto, PaqueteManifiesto, VersionPaquete,
} from './tipos';

interface TransporteMapas {
  indice(id: string, signal?: AbortSignal): Promise<Response>;
  datos(id: string, desde: number, hasta: number, signal?: AbortSignal): Promise<Response>;
}

class IntegridadMapas extends Error {}
class RespuestaMapas extends Error {
  readonly estado: number;
  constructor(estado: number) {
    super(`La descarga respondió HTTP ${estado}.`);
    this.estado = estado;
  }
}

const enCurso = new Set<string>();
const REINTENTOS_MS = [1000, 3000, 9000];
const MAX_CORRIDA = 256 * 1024;
const MAX_HUECO = 4 * 1024;

/** Al volver a abrir la pantalla, conserva el avance y deja la reanudación al usuario. */
export async function recuperarDescargasInterrumpidas(): Promise<void> {
  for (const paquete of await leerPaquetes()) {
    if (paquete.pendiente?.estado === 'descargando' && !enCurso.has(paquete.id)) {
      await guardarPaquete({ ...paquete, pendiente: { ...paquete.pendiente, estado: 'incompleto' } });
    }
  }
}

async function obtenerIndice(api: TransporteMapas, p: PaqueteManifiesto, signal?: AbortSignal) {
  const res = await api.indice(p.id, signal);
  if (!res.ok) throw new RespuestaMapas(res.status);
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (await sha256(bytes) !== p.indice_sha256) throw new IntegridadMapas('La huella del índice no coincide.');
  const indice = JSON.parse(new TextDecoder().decode(bytes)) as IndicePaquete;
  if (indice?.v !== 1 || indice.paquete !== p.id || indice.municipio_id !== p.municipio_id ||
      indice.estado_id !== p.estado_id || indice.capa !== p.capa || indice.banda !== p.banda ||
      indice.version !== p.version || indice.bytes !== p.bytes || indice.n !== p.bloques ||
      !Array.isArray(indice.bloques) || indice.bloques.length !== p.bloques) {
    throw new IntegridadMapas('El índice no corresponde al paquete.');
  }
  const ids = new Set<string>();
  let fin = 0;
  for (const b of indice.bloques) {
    if (!b || typeof b.i !== 'string' || ids.has(b.i) || !/^[a-f0-9]{64}$/.test(b.h) ||
        !Number.isSafeInteger(b.l) || b.l <= 0 || b.o !== fin || b.o + b.l > indice.bytes) {
      throw new IntegridadMapas('El índice contiene un bloque inválido.');
    }
    ids.add(b.i);
    fin += b.l;
  }
  if (fin !== indice.bytes) throw new IntegridadMapas('El tamaño del índice no coincide.');
  return { indice, bytesIndice: bytes.byteLength };
}

async function separarBloques(indice: IndicePaquete, comprobarHuella = false, signal?: AbortSignal) {
  const presentes = await bloquesPresentes(indice.bloques.map(b => claveBloque(b.i, b.h)));
  if (comprobarHuella) {
    for (const b of indice.bloques) {
      signal?.throwIfAborted();
      const clave = claveBloque(b.i, b.h);
      if (!presentes.has(clave)) continue;
      const bloque = await leerBloqueCrudo(clave);
      if (!bloque || await sha256(new Uint8Array(bloque.datos)) !== b.h) presentes.delete(clave);
    }
  }
  return {
    reutilizados: indice.bloques.filter(b => presentes.has(claveBloque(b.i, b.h))),
    faltantes: indice.bloques.filter(b => !presentes.has(claveBloque(b.i, b.h))),
  };
}

function corridas(faltantes: BloqueIndice[]): BloqueIndice[][] {
  const resultado: BloqueIndice[][] = [];
  for (const bloque of faltantes) {
    const actual = resultado.at(-1);
    const ultimo = actual?.at(-1);
    if (actual && ultimo && bloque.o - ultimo.o - ultimo.l <= MAX_HUECO &&
        bloque.o + bloque.l - actual[0].o <= MAX_CORRIDA) actual.push(bloque);
    else resultado.push([bloque]);
  }
  return resultado;
}

function esperar(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const id = setTimeout(() => { signal?.removeEventListener('abort', cancelar); resolve(); }, ms);
    function cancelar() { clearTimeout(id); reject(signal?.reason); }
    signal?.addEventListener('abort', cancelar, { once: true });
  });
}

async function reintentar<T>(operacion: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  for (let intento = 0; ; intento++) {
    signal?.throwIfAborted();
    try { return await operacion(); }
    catch (error) {
      signal?.throwIfAborted();
      if (intento === REINTENTOS_MS.length || (error instanceof Error && error.message === 'SESION_EXPIRADA') ||
          (error instanceof RespuestaMapas && error.estado < 500 && error.estado !== 429)) throw error;
      await esperar(REINTENTOS_MS[intento], signal);
    }
  }
}

export async function prepararDescarga(api: TransporteMapas, p: PaqueteManifiesto, cfg: ConfiguracionMapas, signal?: AbortSignal) {
  const { indice, bytesIndice } = await reintentar(() => obtenerIndice(api, p, signal), signal);
  const local = await leerPaquete(p.id);
  const { reutilizados, faltantes } = await separarBloques(indice, local?.activo?.estado === 'danado', signal);
  const transferir = corridas(faltantes).reduce((n, c) => n + c[c.length - 1].o + c[c.length - 1].l - c[0].o, 0);
  const presentes = reutilizados.reduce((n, b) => n + b.l, 0);
  const indiceGuardado = await leerIndice(p.id, p.indice_sha256);
  const espacio = valoresEspacio(p.bytes - presentes, presentes, indiceGuardado ? 0 : bytesIndice, cfg);
  const navegador = await estimarNavegador();
  const usoActual = await usoMapas();
  const limites = revisarLimites(espacio.adicional, usoActual, navegador, cfg);
  return { indice, bytesIndice, espacio: { ...espacio, transferir }, navegador, limites, picoMapas: usoActual + espacio.adicional };
}

export async function descargarPaquete(
  api: TransporteMapas, p: PaqueteManifiesto, municipio: MunicipioManifiesto, cfg: ConfiguracionMapas,
  { signal, progreso }: { signal?: AbortSignal; progreso?: (guardados: number, total: number) => void } = {},
): Promise<void> {
  if (enCurso.has(p.id)) throw new Error('Este mapa ya se está descargando.');
  enCurso.add(p.id);
  try {
    const plan = await prepararDescarga(api, p, cfg, signal);
    signal?.throwIfAborted();
    const existente = await leerPaquete(p.id);
    if (existente?.activo?.sha === p.indice_sha256 && existente.activo.estado === 'completo' &&
        (await separarBloques(plan.indice)).faltantes.length === 0) return;
    if (!plan.limites.cabe) throw new Error(plan.limites.motivos.join(' '));
    if (existente?.pendiente && existente.pendiente.sha !== p.indice_sha256) await descartarPendiente(p.id);
    const version: VersionPaquete = { sha: p.indice_sha256, version: p.version, fecha_cartografia: p.fecha_cartografia,
      bytes: p.bytes, bloques: p.bloques, bbox: p.bbox, atribucion: p.atribucion };
    const local = {
      id: p.id, municipio_id: p.municipio_id, estado_id: p.estado_id, municipio: municipio.municipio, estado: municipio.estado,
      activo: existente?.activo ?? null, descargado_en: existente?.descargado_en ?? null, actualizado_en: new Date().toISOString(),
    };
    await guardarPaquete({ ...local, pendiente: { ...version, estado: 'descargando' } });
    try {
      await guardarIndice({ paquete: p.id, sha: version.sha, indice: plan.indice, bytes: plan.bytesIndice });
      const ref = (b: BloqueIndice) => ({ k: claveBloque(b.i, b.h), paquete: p.id, sha: version.sha, l: b.l });
      const { reutilizados, faltantes } = await separarBloques(plan.indice, existente?.activo?.estado === 'danado', signal);
      await referenciarPresentes(reutilizados.map(ref));
      let guardados = reutilizados.reduce((n, b) => n + b.l, 0);
      progreso?.(guardados, p.bytes);
      for (const corrida of corridas(faltantes)) {
        const desde = corrida[0].o;
        const ultimo = corrida[corrida.length - 1];
        const hasta = ultimo.o + ultimo.l - 1;
        const verificados = await reintentar(async () => {
          const respuesta = await api.datos(p.id, desde, hasta, signal);
          if (!respuesta.ok) throw new RespuestaMapas(respuesta.status);
          const rango = respuesta.headers.get('Content-Range');
          // CORS puede ocultar la cabecera. En ese caso se comprueban longitud y huellas.
          if (respuesta.status !== 206 ||
              ((rango !== null || respuesta.type !== 'cors') && rango !== `bytes ${desde}-${hasta}/${p.bytes}`)) {
            throw new IntegridadMapas('El servidor devolvió un rango distinto al solicitado.');
          }
          const bytes = await respuesta.arrayBuffer();
          if (bytes.byteLength !== hasta - desde + 1) throw new IntegridadMapas('El rango llegó incompleto.');
          return Promise.all(corrida.map(async b => {
            const datos = bytes.slice(b.o - desde, b.o - desde + b.l);
            if (await sha256(new Uint8Array(datos)) !== b.h) throw new IntegridadMapas('La huella de un bloque no coincide.');
            return { b, datos };
          }));
        }, signal);
        for (const { b, datos } of verificados) {
          signal?.throwIfAborted();
          const referencia = ref(b);
          await guardarBloque({ k: referencia.k, i: b.i, h: b.h, l: b.l, datos }, referencia);
          guardados += b.l;
          progreso?.(guardados, p.bytes);
        }
      }
      signal?.throwIfAborted();
      await activarVersion(p.id, { ...version, estado: 'completo' });
    } catch (error) {
      const estado = error instanceof IntegridadMapas && !signal?.aborted ? 'danado' : 'incompleto';
      await guardarPaquete({ ...local, pendiente: { ...version, estado, error: error instanceof Error ? error.message : undefined } });
      throw error;
    }
  } finally {
    enCurso.delete(p.id);
  }
}

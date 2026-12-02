import { useAuthStore } from '../../../store/auth';
import { PROGRAMA_FRIJOL } from '../../../utils/tecnicoDestino';
import { accesosDe, claveBloque, leerBloqueCrudo, leerIndice, leerPaquetes } from './almacenMapas';
import { leerEncabezado, leerSegmento } from './formatoBloque';
import type { CaracteristicaBloque, PaqueteLocal } from './tipos';
import { UMBRALES } from './tipos';

// Contexto de acceso a los mapas (Diseño §5.1, §5.5 y §5.6).
// - La identidad sale SIEMPRE de la sesión de SIMAC (useAuthStore, solo lectura). Nada en IndexedDB dice "quién soy".
// - Toda lectura de bloques exige una capacidad creada con esa identidad y con accesos "vigente" del usuario.
// - Al cerrar sesión o cambiar de usuario se destruye la capacidad, se vacían los cachés y se cancelan las descargas.
// Aislamiento funcional entre usuarios de un mismo dispositivo; no es seguridad frente a quien controla el navegador (§5.10).

export interface Identidad { userId: number }

export function identidadActual(): Identidad | null {
  const { isAuthenticated, user } = useAuthStore.getState();
  if (!isAuthenticated || !user || user.rol !== 'capturista' || !Number.isInteger(user.userId)) return null;
  if (!(user.programas || []).includes(PROGRAMA_FRIJOL)) return null;
  return { userId: user.userId };
}

export interface PaqueteCapacidad {
  paquete: PaqueteLocal;
  sha: string;
  /** clave de bloque por celda "x/y" de la rejilla de zoom 12 */
  celdas: Map<string, string>;
}

export interface Capacidad {
  readonly userId: number;
  readonly generacion: number;
  readonly creada: number;
  readonly paquetes: PaqueteCapacidad[];
  /** celda "x/y" → clave de bloque (una sola por celda) */
  readonly celdas: Map<string, string>;
  /** claves de bloque que esta capacidad puede leer */
  readonly permitidos: Set<string>;
  readonly estados: string[];
  readonly municipios: string[];
  readonly bbox: [number, number, number, number] | null;
  readonly atribucion: string[];
}

let generacion = 0;
let capacidadActual: { userId: number; generacion: number; promesa: Promise<Capacidad | null> } | null = null;
const controladores = new Set<AbortController>();
const oyentes = new Set<() => void>();

/** Avisar a la pantalla y al mapa que los mapas del dispositivo cambiaron (descarga, eliminación, conciliación). */
export function avisarCambioMapas(): void {
  generacion++; // las capacidades anteriores dejan de servir (p. ej. tras una revocación)
  capacidadActual = null;
  segmentos.clear();
  for (const f of oyentes) { try { f(); } catch { /* el oyente no debe romper a los demás */ } }
}

export function suscribirCambiosMapas(f: () => void): () => void { oyentes.add(f); return () => { oyentes.delete(f); }; }

/** Registra una descarga en curso para cancelarla si cambia la sesión. */
export function registrarDescarga(c: AbortController): () => void { controladores.add(c); return () => { controladores.delete(c); }; }

/** Destruye todo el contexto en memoria del usuario. Los datos del dispositivo (IndexedDB) se conservan. */
export function limpiarContextoMapas(): void {
  generacion++;
  capacidadActual = null;
  segmentos.clear();
  for (const c of controladores) c.abort();
  controladores.clear();
  for (const f of oyentes) { try { f(); } catch { /* nada */ } }
}

// Suscripción de solo lectura a la sesión: no modifica store/auth.ts.
let ultimo: { a: boolean; u: number | null } = { a: useAuthStore.getState().isAuthenticated, u: useAuthStore.getState().user?.userId ?? null };
useAuthStore.subscribe((s) => {
  const ahora = { a: s.isAuthenticated, u: s.user?.userId ?? null };
  if (ahora.a !== ultimo.a || ahora.u !== ultimo.u) limpiarContextoMapas();
  ultimo = ahora;
});

const celdaDe = (i: string): string => i.split('/').slice(2).join('/');

async function construirCapacidad(userId: number, gen: number): Promise<Capacidad | null> {
  const vigentes = new Set((await accesosDe(userId)).filter((a) => a.estado === 'vigente').map((a) => a.paquete));
  const paquetes = (await leerPaquetes())
    .filter((p) => vigentes.has(p.id) && p.activo && p.activo.estado !== 'danado')
    .sort((a, b) => (b.descargado_en || '').localeCompare(a.descargado_en || ''));
  const lista: PaqueteCapacidad[] = [];
  const celdas = new Map<string, string>();
  const permitidos = new Set<string>();
  let bbox: [number, number, number, number] | null = null;
  const atribucion = new Set<string>();
  for (const p of paquetes) {
    const activo = p.activo!;
    const indice = await leerIndice(p.id, activo.sha);
    if (!indice) continue;
    const mias = new Map<string, string>();
    for (const b of indice.bloques) {
      const k = claveBloque(b.i, b.h);
      const c = celdaDe(b.i);
      mias.set(c, k);
      permitidos.add(k);
      if (!celdas.has(c)) celdas.set(c, k); // el paquete descargado más recientemente tiene prioridad
    }
    lista.push({ paquete: p, sha: activo.sha, celdas: mias });
    const [o, s, e, n] = activo.bbox;
    bbox = bbox ? [Math.min(bbox[0], o), Math.min(bbox[1], s), Math.max(bbox[2], e), Math.max(bbox[3], n)] : [o, s, e, n];
    for (const a of activo.atribucion) atribucion.add(a);
  }
  if (gen !== generacion) return null; // la sesión cambió mientras se construía
  return Object.freeze({
    userId, generacion: gen, creada: Date.now(), paquetes: lista, celdas, permitidos,
    estados: [...new Set(lista.map((x) => x.paquete.estado_id))],
    municipios: [...new Set(lista.map((x) => x.paquete.municipio_id))],
    bbox, atribucion: [...atribucion],
  });
}

/** Capacidad del usuario de la sesión actual (o null si no es un técnico de Frijol). Funciona sin red. */
export function obtenerCapacidad(): Promise<Capacidad | null> {
  const id = identidadActual();
  if (!id) return Promise.resolve(null);
  if (capacidadActual && capacidadActual.userId === id.userId && capacidadActual.generacion === generacion) return capacidadActual.promesa;
  const gen = generacion;
  const promesa = construirCapacidad(id.userId, gen).catch((error: unknown) => {
    if (capacidadActual?.generacion === gen) capacidadActual = null;
    throw error;
  });
  capacidadActual = { userId: id.userId, generacion: gen, promesa };
  return promesa;
}

function exigir(cap: Capacidad, k: string): void {
  const id = identidadActual();
  if (!id || id.userId !== cap.userId || cap.generacion !== generacion) throw new Error('CAPACIDAD_INVALIDA');
  if (!cap.permitidos.has(k)) throw new Error('BLOQUE_NO_PERMITIDO');
}

// ── Lectura de segmentos con caché en memoria (LRU sencillo) ─────────────────────────────────────────────────────
const MAX_SEGMENTOS = 600;
const segmentos = new Map<string, Promise<CaracteristicaBloque[]>>();

/** Índice del último segmento que se dibuja a un zoom dado (zoom 10–11 → 0; 12 → 1; 13–14 → 2; 15–16 → 3; 17+ → 4). */
export function segmentoHasta(zoom: number): number {
  let s = -1;
  UMBRALES.forEach((u, i) => { if (zoom >= u) s = i; });
  return s;
}

/** Características de un segmento de un bloque. Exige capacidad. Si el bloque no está, devuelve []. */
export function leerSegmentoBloque(cap: Capacidad, k: string, segmento: number): Promise<CaracteristicaBloque[]> {
  exigir(cap, k);
  const clave = `${cap.generacion}|${k}|${segmento}`;
  const hay = segmentos.get(clave);
  if (hay) { segmentos.delete(clave); segmentos.set(clave, hay); return hay; }
  const p = leerBloqueCrudo(k).then(async (b) => {
    if (!b) return [];
    return leerSegmento(b.datos, segmento, leerEncabezado(b.datos));
  }).catch((error: unknown) => {
    segmentos.delete(clave);
    throw error;
  });
  segmentos.set(clave, p);
  if (segmentos.size > MAX_SEGMENTOS) segmentos.delete(segmentos.keys().next().value as string);
  return p;
}

/** Características de los segmentos 0..hasta de un bloque. */
export async function leerBloque(cap: Capacidad, k: string, hasta: number): Promise<CaracteristicaBloque[]> {
  const partes = await Promise.all(Array.from({ length: hasta + 1 }, (_, s) => leerSegmentoBloque(cap, k, s)));
  return partes.flat();
}

/** Solo para pruebas: tamaño del contexto en memoria. */
export function diagnosticoContexto(): { generacion: number; capacidad: boolean; segmentos: number; descargas: number } {
  return { generacion, capacidad: !!capacidadActual, segmentos: segmentos.size, descargas: controladores.size };
}

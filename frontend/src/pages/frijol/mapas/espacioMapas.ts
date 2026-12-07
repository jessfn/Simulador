import { bytesIndicesGuardados, leerRefs } from './almacenMapas';
import type { ConfiguracionMapas } from './tipos';

// Espacio de los mapas (R2.5 y R6.3, aprobados; Diseño §4.3, §4.6 y §7).

export const MB = 1024 * 1024;

export interface EstimacionNavegador { cuota: number | null; uso: number | null; persistente: boolean | null }

export async function estimarNavegador(): Promise<EstimacionNavegador> {
  const st = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  let cuota: number | null = null, uso: number | null = null, persistente: boolean | null = null;
  try { if (st?.estimate) { const e = await st.estimate(); cuota = e.quota ?? null; uso = e.usage ?? null; } } catch { /* no disponible */ }
  try { if (st?.persisted) persistente = await st.persisted(); } catch { /* no disponible */ }
  return { cuota, uso, persistente };
}

/** Pide almacenamiento persistente (R7.4). Devuelve null si el navegador no lo permite preguntar. */
export async function pedirPersistente(): Promise<boolean | null> {
  try { return navigator.storage?.persist ? await navigator.storage.persist() : null; } catch { return null; }
}

/** Tamaño estimado de bloques e índices. Cada bloque cuenta una sola vez aunque lo usen varios paquetes o usuarios. */
export async function usoMapas(): Promise<number> {
  const [refs, bytesIndices] = await Promise.all([leerRefs(), bytesIndicesGuardados()]);
  const vistos = new Map<string, number>();
  for (const r of refs) vistos.set(r.k, r.l);
  let s = bytesIndices; for (const l of vistos.values()) s += l;
  return s;
}

export interface ValoresEspacio {
  /** (a) bytes a transferir (exacto). */
  transferir: number;
  /** (b) bytes ya presentes en el dispositivo. */
  presentes: number;
  /** (c) espacio adicional estimado en IndexedDB: (a) × factor + índices. */
  adicional: number;
  /** (d) tamaño total: (a) + (b). */
  total: number;
}

export function valoresEspacio(transferir: number, presentes: number, bytesIndices: number, cfg: ConfiguracionMapas): ValoresEspacio {
  return { transferir, presentes, adicional: Math.ceil(transferir * cfg.factor_indexeddb + bytesIndices), total: transferir + presentes };
}

export interface ResultadoLimites { cabe: boolean; motivos: string[]; disponibleReserva: number | null }

/**
 * Compara (c) —o el pico en una actualización— con los tres límites: por descarga, por dispositivo (uso actual + c)
 * y reserva de cuota (c ≤ (cuota − uso) × pct). Se aplica el menor.
 */
export function revisarLimites(adicional: number, usoActualMapas: number, nav: EstimacionNavegador, cfg: ConfiguracionMapas): ResultadoLimites {
  const motivos: string[] = [];
  if (adicional > cfg.max_descarga_mb * MB) motivos.push(`La descarga ocupa ${fmtBytes(adicional)} y el máximo por descarga es ${cfg.max_descarga_mb} MB. Elige menos municipios.`);
  if (usoActualMapas + adicional > cfg.max_dispositivo_mb * MB) motivos.push(`Con esta descarga los mapas ocuparían ${fmtBytes(usoActualMapas + adicional)} y el máximo en el teléfono es ${cfg.max_dispositivo_mb} MB. Elimina mapas que no uses.`);
  let disponibleReserva: number | null = null;
  if (nav.cuota != null && nav.uso != null) {
    disponibleReserva = Math.max(0, Math.floor((nav.cuota - nav.uso) * (cfg.reserva_cuota_pct / 100)));
    if (adicional > disponibleReserva) motivos.push(`No hay espacio suficiente: faltan ${fmtBytes(adicional - disponibleReserva)} para esta descarga. Libera espacio en el teléfono.`);
  }
  return { cabe: motivos.length === 0, motivos, disponibleReserva };
}

export function fmtBytes(b: number): string {
  if (b < 1024) return `${b} B`;
  if (b < MB) return `${(b / 1024).toLocaleString('es-MX', { maximumFractionDigits: 0 })} KB`;
  return `${(b / MB).toLocaleString('es-MX', { maximumFractionDigits: 1 })} MB`;
}

export const esErrorDeCuota = (e: unknown): boolean =>
  !!e && typeof e === 'object' && 'name' in e && ((e as { name: string }).name === 'QuotaExceededError' || (e as { name: string }).name === 'NS_ERROR_DOM_QUOTA_REACHED');

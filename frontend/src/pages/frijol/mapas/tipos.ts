// Tipos de los mapas sin conexión de Frijol (Etapa 1: referencia vectorial del INEGI).
// Ver .kiro/specs/mapas-offline-frijol/design.md §4.2 y §4.8. Mismo contrato que backend/src/types/mapas.ts.

export interface BloqueIndice {
  /** Identificador global: "ref/12/<x>/<y>". */
  i: string;
  /** Desplazamiento en datos.bin. */
  o: number;
  /** Longitud en bytes. */
  l: number;
  /** SHA-256 del bloque (hexadecimal). */
  h: string;
}

export interface IndicePaquete {
  v: 1;
  paquete: string;
  municipio_id: string;
  estado_id: string;
  capa: 'ref';
  banda: 'r1';
  version: string;
  umbrales: number[];
  rejilla: { zb: number };
  margen_m: number;
  bbox: [number, number, number, number];
  bytes: number;
  n: number;
  bloques: BloqueIndice[];
}

export interface PaqueteManifiesto {
  id: string;
  municipio_id: string;
  estado_id: string;
  capa: 'ref';
  banda: 'r1';
  version: string;
  indice_sha256: string;
  bytes: number;
  bloques: number;
  bbox: [number, number, number, number];
  fecha_cartografia: string;
  atribucion: string[];
}

export interface ConfiguracionMapas {
  max_descarga_mb: number;
  max_dispositivo_mb: number;
  reserva_cuota_pct: number;
  factor_indexeddb: number;
  aviso_referencia_meses: number;
}

export interface MunicipioManifiesto {
  municipio_id: string;
  estado_id: string;
  municipio: string;
  estado: string;
  paquetes: PaqueteManifiesto[];
}

export interface Manifiesto {
  v: 1;
  generado_en: string;
  usuario_id: number;
  catalogo_generado_en: string | null;
  configuracion: ConfiguracionMapas;
  estados: Array<{ estado_id: string; estado: string; limites: boolean; limites_bytes?: number }>;
  municipios: MunicipioManifiesto[];
}

/** Versión de un paquete guardada en el dispositivo (la activa o la que se está descargando). */
export interface VersionPaquete {
  sha: string;
  version: string;
  fecha_cartografia: string;
  bytes: number;
  bloques: number;
  bbox: [number, number, number, number];
  atribucion: string[];
}

export type EstadoActivo = 'completo' | 'faltante' | 'danado';
export type EstadoPendiente = 'descargando' | 'incompleto' | 'danado';

/** Paquete en el dispositivo. Sin datos personales: solo cartografía y metadatos. */
export interface PaqueteLocal {
  id: string;
  municipio_id: string;
  estado_id: string;
  municipio: string;
  estado: string;
  /** Versión utilizable. Solo se reemplaza al activar una nueva ya completa y verificada (R6.3). */
  activo: (VersionPaquete & { estado: EstadoActivo }) | null;
  /** Versión en descarga (primera descarga o actualización). */
  pendiente: (VersionPaquete & { estado: EstadoPendiente; error?: string }) | null;
  descargado_en: string | null;
  actualizado_en: string;
}

export type EstadoAcceso = 'vigente' | 'revocado' | 'quitado';

export interface AccesoLocal {
  usuario: number;
  paquete: string;
  estado: EstadoAcceso;
  verificado_en: string;
}

/** Bloque guardado: clave = "<i>|<h>", así dos versiones del mismo bloque conviven hasta activar la nueva. */
export interface BloqueLocal {
  k: string;
  i: string;
  h: string;
  l: number;
  datos: ArrayBuffer;
}

/** Referencia de una versión de paquete a un bloque. */
export interface RefLocal {
  k: string;
  paquete: string;
  sha: string;
}

// ── Contenido de un bloque (segmentos) ──────────────────────────────────────────────────────────────────────────
export interface ViaBloque { k: 'v'; c: 1 | 2 | 3; n?: string; g: number[] }
export interface LocalidadBloque { k: 'l'; t: 'u' | 'ra' | 'rp' | 'ag'; n: string; p: [number, number]; id: string; s?: 0 }
export type CaracteristicaBloque = ViaBloque | LocalidadBloque;

/** Umbrales de zoom de los 5 segmentos (Diseño §4.2; vías por ESCALA_VIS del INEGI). */
export const UMBRALES = [10, 12, 13, 15, 17] as const;
export const ZOOM_REJILLA = 12;
export const ZOOM_MINIMO_REFERENCIA = 10;

// Tipos de los mapas sin conexión de Frijol (Etapa 1: referencia vectorial del INEGI).
// Ver .kiro/specs/mapas-offline-frijol/design.md §4.

/** Clase de vía: 1 carretera/autopista, 2 camino/calle, 3 vereda/andador. */
export type ClaseVia = 1 | 2 | 3;

/** Tipo de localidad: u (urbana), ra (rural amanzanada), rp (rural puntual), ag (solo AGEEML). */
export type TipoLocalidad = 'u' | 'ra' | 'rp' | 'ag';

/** Característica lineal de vía en el formato de bloque vectorial. */
export interface ViaCaracteristica {
  k: 'v';
  c: ClaseVia;
  n?: string;
  g: number[]; // pares lon, lat; primero absoluto y siguientes diferencias en 1e-5°
}

/** Característica puntual de localidad en el formato de bloque vectorial. */
export interface LocalidadCaracteristica {
  k: 'l';
  t: TipoLocalidad;
  n: string;
  p: [number, number]; // [lon, lat] en 1e-5°
  id: string; // clave geoestadística de 9 dígitos (CVEGEO)
  s?: number; // 0 si proviene únicamente del Marco 2025 sin clave en AGEEML
}

/** Característica asignada a un umbral de zoom mínimo m. */
export interface CaracteristicaConZoom {
  m: number; // 10, 12, 13, 15 o 17
  f: ViaCaracteristica | LocalidadCaracteristica;
}

/** Contenido decodificado de un segmento de bloque. */
export interface SegmentoBloque {
  f: Array<ViaCaracteristica | LocalidadCaracteristica>;
}

/** Un bloque dentro de datos.bin de un paquete. */
export interface BloqueIndice {
  /** Identificador global del bloque: "<capa>/<zoom de la rejilla>/<x>/<y>". */
  i: string;
  /** Desplazamiento en datos.bin. */
  o: number;
  /** Longitud en bytes. */
  l: number;
  /** SHA-256 del bloque (hexadecimal). */
  h: string;
}

export interface FuentePaquete {
  id: string;
  producto: string;
  atribucion: string;
  licencia: string;
}

/** indice.json de un paquete. */
export interface IndicePaquete {
  v: 1;
  paquete: string;
  municipio_id: string;
  estado_id: string;
  capa: 'ref';
  banda: 'r1';
  version: string;
  generado_en: string;
  fuentes: FuentePaquete[];
  rejilla: { zb: number };
  umbrales: number[];
  margen_m: number;
  bbox: [number, number, number, number];
  bytes: number;
  n: number;
  bloques: BloqueIndice[];
}

/** Entrada del catálogo (catalogo.json) para un paquete. */
export interface PaqueteCatalogo {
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
  /** Carpeta del paquete dentro de MAPAS_DIR (la elige el constructor, nunca la entrada del usuario). */
  carpeta: string;
}

export interface CatalogoMapas {
  v: 1;
  generado_en: string;
  paquetes: Record<string, PaqueteCatalogo>;
}

export interface MunicipioAutorizado {
  municipio_id: string;
  estado_id: string;
  municipio: string;
  estado: string;
}

export interface ConfiguracionMapas {
  max_descarga_mb: number;
  max_dispositivo_mb: number;
  reserva_cuota_pct: number;
  factor_indexeddb: number;
  aviso_referencia_meses: number;
}

export interface ManifiestoMapas {
  v: 1;
  generado_en: string;
  usuario_id: number;
  catalogo_generado_en: string | null;
  configuracion: ConfiguracionMapas;
  estados: Array<{ estado_id: string; estado: string; limites: boolean }>;
  municipios: Array<MunicipioAutorizado & { paquetes: Array<Omit<PaqueteCatalogo, 'carpeta'>> }>;
}

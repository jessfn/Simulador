// Mapas sin conexión de Frijol: zonas autorizadas por tecnico_zona, catálogo de paquetes y manifiesto.
// No escribe en la base de datos. Los archivos se leen de MAPAS_DIR (fuera del repositorio) y de backend/data/mapas/limites.
import fs from 'fs';
import path from 'path';
import pool from '../config/database';
import type { CatalogoMapas, ConfiguracionMapas, ManifiestoMapas, MunicipioAutorizado, PaqueteCatalogo } from '../types/mapas';

export const ID_PAQUETE_RE = /^[a-z0-9-]{1,80}$/;
export const ID_ESTADO_RE = /^\d{2}$/;

type FilaZona = { [K in keyof MunicipioAutorizado]: MunicipioAutorizado[K] | null };
type Consulta = (texto: string, valores: unknown[]) => Promise<{ rows: FilaZona[] }>;

const numero = (v: string | undefined, porOmision: number): number => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : porOmision;
};

export function configuracionMapas(env: NodeJS.ProcessEnv = process.env): ConfiguracionMapas {
  return {
    max_descarga_mb: numero(env.MAPAS_MAX_DESCARGA_MB, 1024),
    max_dispositivo_mb: numero(env.MAPAS_MAX_DISPOSITIVO_MB, 3072),
    reserva_cuota_pct: numero(env.MAPAS_RESERVA_CUOTA_PCT, 50),
    factor_indexeddb: numero(env.MAPAS_FACTOR_INDEXEDDB, 1.1),
    aviso_referencia_meses: numero(env.MAPAS_AVISO_REFERENCIA_MESES, 24),
  };
}

export function directorioMapas(env: NodeJS.ProcessEnv = process.env): string | null {
  return env.MAPAS_DIR ? path.resolve(env.MAPAS_DIR) : null;
}

export function directorioLimites(env: NodeJS.ProcessEnv = process.env): string {
  return env.MAPAS_LIMITES_DIR ? path.resolve(env.MAPAS_LIMITES_DIR) : path.resolve(__dirname, '../../data/mapas/limites');
}

// ── Zonas autorizadas (tecnico_zona expandida con geo_municipio), con caché de 60 s por técnico ─────────────────
const SQL_ZONAS = `
  SELECT gm.municipio_id AS municipio_id, gm.estado_id AS estado_id, gm.nombre AS municipio, ge.nombre AS estado
  FROM tecnico_zona z
  LEFT JOIN geo_municipio gm ON gm.estado_id = z.estado_id AND (z.municipio_id IS NULL OR gm.municipio_id = z.municipio_id)
  LEFT JOIN geo_estado ge ON ge.estado_id = gm.estado_id
  WHERE z.usuario_id = $1
  ORDER BY gm.estado_id, gm.municipio_id`;

const cacheZonas = new Map<number, { hasta: number; filas: MunicipioAutorizado[] }>();
const TTL_ZONAS_MS = 60_000;

export async function municipiosAutorizados(usuarioId: number, consulta: Consulta = (t, v) => pool.query(t, v)): Promise<MunicipioAutorizado[]> {
  const ahora = Date.now();
  const c = cacheZonas.get(usuarioId);
  if (c && c.hasta > ahora) return c.filas;
  const r = await consulta(SQL_ZONAS, [usuarioId]);
  const vistos = new Set<string>();
  const filas: MunicipioAutorizado[] = [];
  let incoherentes = 0;
  for (const fila of r.rows) {
    const { municipio_id, estado_id, municipio, estado } = fila;
    if (municipio_id === null || estado_id === null || municipio === null || estado === null) {
      incoherentes++;
      continue;
    }
    if (vistos.has(municipio_id)) continue;
    vistos.add(municipio_id);
    filas.push({ municipio_id, estado_id, municipio, estado });
  }
  if (incoherentes > 0) console.warn(`[mapas] asignaciones incoherentes descartadas: ${incoherentes}`);
  cacheZonas.set(usuarioId, { hasta: ahora + TTL_ZONAS_MS, filas });
  if (cacheZonas.size > 5000) cacheZonas.clear();
  return filas;
}

export function limpiarCacheZonas(): void { cacheZonas.clear(); }

// ── Catálogo (catalogo.json en MAPAS_DIR), recargado si cambia la fecha del archivo ─────────────────────────────
let cacheCatalogo: { ruta: string; mtimeMs: number; catalogo: CatalogoMapas } | null = null;

export function leerCatalogo(dir: string | null = directorioMapas()): CatalogoMapas | null {
  if (!dir) return null;
  const ruta = path.join(dir, 'catalogo.json');
  let st: fs.Stats;
  try { st = fs.statSync(ruta); } catch { return null; }
  if (cacheCatalogo && cacheCatalogo.ruta === ruta && cacheCatalogo.mtimeMs === st.mtimeMs) return cacheCatalogo.catalogo;
  try {
    const catalogo = JSON.parse(fs.readFileSync(ruta, 'utf8')) as CatalogoMapas;
    if (catalogo?.v !== 1 || typeof catalogo.generado_en !== 'string' ||
        !catalogo.paquetes || typeof catalogo.paquetes !== 'object' || Array.isArray(catalogo.paquetes)) return null;
    for (const [id, paquete] of Object.entries(catalogo.paquetes)) {
      if (!paquete || paquete.id !== id || !ID_PAQUETE_RE.test(id) ||
          typeof paquete.municipio_id !== 'string') return null;
    }
    cacheCatalogo = { ruta, mtimeMs: st.mtimeMs, catalogo };
    return catalogo;
  } catch { return null; }
}

/** Paquete del catálogo, solo si su municipio está autorizado. Nunca construye rutas con la entrada del usuario. */
export function paqueteAutorizado(id: string, autorizados: MunicipioAutorizado[], catalogo: CatalogoMapas | null): PaqueteCatalogo | null {
  if (!ID_PAQUETE_RE.test(id) || !catalogo) return null;
  const p = Object.prototype.hasOwnProperty.call(catalogo.paquetes, id) ? catalogo.paquetes[id] : undefined;
  if (!p || !autorizados.some((m) => m.municipio_id === p.municipio_id)) return null;
  return p;
}

/** Ruta absoluta de un archivo del paquete. Comprueba que quede dentro de MAPAS_DIR. */
export function rutaArchivoPaquete(p: PaqueteCatalogo, archivo: 'indice.json' | 'datos.bin', dir: string | null = directorioMapas()): string | null {
  if (!dir || !/^[a-z0-9-]{1,80}$/.test(p.carpeta)) return null;
  const ruta = path.resolve(dir, p.carpeta, archivo);
  if (!ruta.startsWith(path.resolve(dir) + path.sep)) return null;
  return fs.existsSync(ruta) ? ruta : null;
}

export function rutaLimitesEstado(estadoId: string, dir: string = directorioLimites()): string | null {
  if (!ID_ESTADO_RE.test(estadoId)) return null;
  const ruta = path.join(dir, `${estadoId}.geojson`);
  return fs.existsSync(ruta) ? ruta : null;
}

export function armarManifiesto(usuarioId: number, autorizados: MunicipioAutorizado[], catalogo: CatalogoMapas | null): ManifiestoMapas {
  const porMunicipio = new Map<string, PaqueteCatalogo[]>();
  for (const p of Object.values(catalogo?.paquetes || {})) {
    const l = porMunicipio.get(p.municipio_id) || [];
    l.push(p);
    porMunicipio.set(p.municipio_id, l);
  }
  const estados = new Map<string, string>();
  for (const m of autorizados) estados.set(m.estado_id, m.estado);
  return {
    v: 1,
    generado_en: new Date().toISOString(),
    usuario_id: usuarioId,
    catalogo_generado_en: catalogo?.generado_en || null,
    configuracion: configuracionMapas(),
    estados: [...estados].map(([estado_id, estado]) => ({ estado_id, estado, limites: !!rutaLimitesEstado(estado_id) })),
    municipios: autorizados.map((m) => ({
      ...m,
      paquetes: (porMunicipio.get(m.municipio_id) || []).map(({ carpeta: _carpeta, ...resto }) => resto),
    })),
  };
}

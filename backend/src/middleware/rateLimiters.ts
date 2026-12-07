import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import type { AuthRequest } from './auth';

/** Rate limit estricto para endpoints de autenticación (login, registro, PIN). */
export const authLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos. Intenta de nuevo en unos minutos.' },
});

/** Subidas sin sesión de la foto del aviso de privacidad; deja margen para retomar la foto varias veces. */
export const subidaFotoVerificacionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Subiste demasiadas fotos en poco tiempo. Intenta de nuevo en unos minutos.' },
});

/**
 * T09 §9.3 (auditoría B8): límite de consultas de CURP de frijol, POR TÉCNICO (no por computadora).
 * Cada consulta gasta cuota de RENAPO/SADER y, sin límite, alguien podría recorrer CURP una tras otra.
 * Propuesta: 40 consultas cada 15 minutos por técnico. Un técnico en campo atiende una persona cada varios minutos
 * (consulta, a veces una segunda por una CURP mal escrita), así que 40 en 15 minutos no se alcanza en un uso normal,
 * mientras que recorrer CURP a mano o con un programa se corta de inmediato. Se puede ajustar sin tocar el código con
 * CONSULTA_CURP_MAX y CONSULTA_CURP_VENTANA_MIN en el .env (el ambiente de pruebas lo sube para correr sus pruebas).
 */
const CONSULTA_CURP_MAX = Number(process.env.CONSULTA_CURP_MAX) > 0 ? Number(process.env.CONSULTA_CURP_MAX) : 40;
const CONSULTA_CURP_VENTANA_MIN = Number(process.env.CONSULTA_CURP_VENTANA_MIN) > 0 ? Number(process.env.CONSULTA_CURP_VENTANA_MIN) : 15;
export const consultaCurpLimiter = rateLimit({
  windowMs: CONSULTA_CURP_VENTANA_MIN * 60 * 1000,
  max: CONSULTA_CURP_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: any) => (req.user?.userId ? `tecnico:${req.user.userId}` : ipKeyGenerator(req.ip || '')),
  message: { error: 'Hiciste muchas consultas en poco tiempo. Espera unos minutos.', codigo: 'DEMASIADAS_CONSULTAS' },
});

/**
 * Mapas sin conexión de Frijol: límite de peticiones de descarga POR TÉCNICO. Un municipio de referencia vectorial son
 * unas pocas peticiones (manifiesto, índice y uno o dos rangos de datos), así que 600 cada 15 minutos no se alcanza en uso
 * normal y frena descargas masivas. Ajustable con MAPAS_LIMITE_MAX y MAPAS_LIMITE_VENTANA_MIN.
 */
const MAPAS_LIMITE_MAX = Number(process.env.MAPAS_LIMITE_MAX) > 0 ? Number(process.env.MAPAS_LIMITE_MAX) : 600;
const MAPAS_LIMITE_VENTANA_MIN = Number(process.env.MAPAS_LIMITE_VENTANA_MIN) > 0 ? Number(process.env.MAPAS_LIMITE_VENTANA_MIN) : 15;
export const mapasLimiter = rateLimit({
  windowMs: MAPAS_LIMITE_VENTANA_MIN * 60 * 1000,
  max: MAPAS_LIMITE_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: AuthRequest) => (req.user?.userId ? `mapas:${req.user.userId}` : ipKeyGenerator(req.ip || '')),
  message: { error: 'Hiciste muchas descargas de mapas en poco tiempo. Espera unos minutos.', codigo: 'DEMASIADAS_DESCARGAS' },
});

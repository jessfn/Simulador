import { Router, Response, NextFunction } from 'express';
import type { SendFileOptions } from 'express-serve-static-core';
import { authMiddleware, requiereCapturista, AuthRequest } from '../middleware/auth';
import { requierePrograma } from '../middleware/programa';
import { mapasLimiter } from '../middleware/rateLimiters';
import { PROGRAMA_FRIJOL } from '../utils/programas';
import {
  armarManifiesto, leerCatalogo, municipiosAutorizados, paqueteAutorizado, rutaArchivoPaquete, rutaLimitesEstado,
  ID_ESTADO_RE,
} from '../services/mapasFrijol';

// Mapas sin conexión de Frijol (Etapa 1: referencia vectorial del INEGI). Solo técnicos con el programa de frijol.
// Cada petición valida la zona del técnico (tecnico_zona) en el servidor: lo no autorizado responde 404.
// No escribe en la base de datos. Ver .kiro/specs/mapas-offline-frijol/design.md §4.7.
const router = Router();
router.use(authMiddleware, requiereCapturista, requierePrograma(PROGRAMA_FRIJOL), mapasLimiter);

const noEncontrado = (res: Response): void => { res.status(404).json({ error: 'No encontrado' }); };

function registrarDescarga(req: AuthRequest, res: Response, recurso: string): void {
  if (req.method !== 'GET') return;
  res.once('finish', () => {
    if (res.statusCode !== 200 && res.statusCode !== 206) return;
    const bytes = Number(res.getHeader('Content-Length'));
    if (Number.isSafeInteger(bytes) && bytes >= 0) {
      console.log(`[mapas] usuario=${req.user?.userId} ${recurso} bytes=${bytes}`);
    }
  });
}

/** sendFile con manejo de errores propio: un rango imposible responde 416 (con Content-Range) y no llega al manejador global. */
function enviarArchivo(res: Response, ruta: string, opciones: SendFileOptions = {}): Promise<void> {
  return new Promise((resolve) => {
    res.sendFile(ruta, opciones, (err?: Error & { status?: number; statusCode?: number; headers?: Record<string, string> }) => {
      if (err && !res.headersSent) {
        const estado = err.status || err.statusCode || 500;
        if (estado === 416) {
          for (const [k, v] of Object.entries(err.headers || {})) res.setHeader(k, v);
          res.status(416).json({ error: 'Rango no válido' });
        } else if (estado === 404) noEncontrado(res);
        else { console.error('Error al enviar archivo de mapas:', err.message); res.status(500).json({ error: 'No se pudo atender la solicitud de mapas.' }); }
      }
      resolve();
    });
  });
}

function conError(fn: (req: AuthRequest, res: Response) => Promise<void>) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    fn(req, res).catch((e) => {
      console.error('Error en /api/frijol/mapas:', e instanceof Error ? e.message : e);
      if (!res.headersSent) res.status(500).json({ error: 'No se pudo atender la solicitud de mapas.' });
      else next(e);
    });
  };
}

// GET /api/frijol/mapas/manifiesto · zonas del técnico y paquetes disponibles
router.get('/manifiesto', conError(async (req, res) => {
  const autorizados = await municipiosAutorizados(req.user!.userId);
  res.setHeader('Cache-Control', 'private, no-store');
  res.json(armarManifiesto(req.user!.userId, autorizados, leerCatalogo()));
}));

// GET /api/frijol/mapas/paquetes/:id/indice · índice del paquete (bloques, desplazamientos y huellas)
router.get('/paquetes/:id/indice', conError(async (req, res) => {
  const p = paqueteAutorizado(String(req.params.id), await municipiosAutorizados(req.user!.userId), leerCatalogo());
  const ruta = p && rutaArchivoPaquete(p, 'indice.json');
  if (!ruta) { noEncontrado(res); return; }
  registrarDescarga(req, res, `indice ${p!.id}`);
  res.setHeader('Cache-Control', 'private, no-store');
  await enviarArchivo(res.type('application/json'), ruta);
}));

// GET /api/frijol/mapas/paquetes/:id/datos · bloques concatenados (admite Range)
router.get('/paquetes/:id/datos', conError(async (req, res) => {
  const p = paqueteAutorizado(String(req.params.id), await municipiosAutorizados(req.user!.userId), leerCatalogo());
  const ruta = p && rutaArchivoPaquete(p, 'datos.bin');
  if (!ruta) { noEncontrado(res); return; }
  registrarDescarga(req, res, `datos ${p!.id}`);
  res.setHeader('Cache-Control', 'private, no-store');
  await enviarArchivo(res, ruta, { acceptRanges: true, headers: { 'Content-Type': 'application/octet-stream' } });
}));

// GET /api/frijol/mapas/limites/:estado_id · límites municipales del estado (GeoJSON), solo de estados de su zona
router.get('/limites/:estado_id', conError(async (req, res) => {
  const estadoId = String(req.params.estado_id);
  if (!ID_ESTADO_RE.test(estadoId)) { noEncontrado(res); return; }
  const autorizados = await municipiosAutorizados(req.user!.userId);
  const ruta = autorizados.some((m) => m.estado_id === estadoId) ? rutaLimitesEstado(estadoId) : null;
  if (!ruta) { noEncontrado(res); return; }
  registrarDescarga(req, res, `limites ${estadoId}`);
  res.setHeader('Cache-Control', 'private, no-store');
  await enviarArchivo(res.type('application/geo+json'), ruta);
}));

export default router;

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import rateLimit from 'express-rate-limit';
import authRoutes from './routes/auth';
import bodegasRoutes from './routes/bodegas';
import misBodegasRoutes from './routes/mis-bodegas';
import misInventariosRoutes from './routes/mis-inventarios';
import preciosMaizRoutes from './routes/precios-maiz';
// DESACTIVADO 2026-09-21 — CRIT-01, ver app.use más abajo.
// import producersRoutes from './routes/producers';
import upsRoutes from './routes/ups';
import cyclesRoutes from './routes/cycles';
import catalogosProductorRoutes from './routes/catalogos-productor';
import seguimientoRoutes from './routes/seguimiento';
import alertasRoutes from './routes/alertas';
import infraestructuraRoutes from './routes/infraestructura';
import preciosRoutes from './routes/precios';
import publicoRoutes from './routes/publico';
import preciosSistemaRoutes from './routes/precios-sistema';
import adminRoutes from './routes/admin';
import adminMercadoRoutes from './routes/admin-mercado';
import adminPermisosRoutes from './routes/admin-permisos';
import insumosAdminRoutes from './routes/insumos-admin';
import misUpsRoutes from './routes/mis-ups';
import misProductoresRoutes from './routes/mis-productores';
import homeRoutes from './routes/home';
import dashboardAdminRoutes from './routes/dashboard-admin';
import bodegueroRoutes from './routes/bodeguero';
import senalesCompraRoutes from './routes/senales-compra';
import propuestasRoutes from './routes/propuestas';
import filtrosGuardadosRoutes from './routes/filtros-guardados';
import transaccionesRoutes from './routes/transacciones';
import tarifarioRoutes from './routes/tarifario';
import catConceptosRoutes from './routes/cat-conceptos-servicio';
import ventanillasRoutes from './routes/ventanillas';
import ofertaRoutes from './routes/oferta';
import productoresRoutes from './routes/productores';
import disponibilidadRoutes from './routes/disponibilidad';
import productorRoutes from './routes/productor';
import fotosVerificacionRoutes from './routes/fotos-verificacion';
import tecnicoRoutes from './routes/tecnico';
import adminTecnicosRoutes from './routes/admin-tecnicos';
import adminFrijolRoutes from './routes/admin-frijol';
import senasicaRoutes from './routes/senasica';
import exportarBdRoutes from './routes/exportar-bd';
import chatRoutes, { adminChatRouter } from './routes/chat';
import frijolRoutes from './routes/frijol';
import frijolMapasRoutes from './routes/frijol-mapas';
import { scheduleBodegaDailyJobs } from './jobs/bodegaDailyJobs';
import { schedulePreciosCron } from './jobs/preciosCron';
import { scheduleFrijolVerificacion } from './jobs/frijolVerificacion';
import { scheduleSolicitudesVencimiento } from './jobs/solicitudesVencimiento';
import solicitudesCambioRoutes from './routes/solicitudes-cambio';
import adminSolicitudesRoutes from './routes/admin-solicitudes';
import { postgisDisponible } from './utils/postgis';
import pool from './config/database';
import { cargarTablasCompatibilidad } from './config/compatibilidadApi';

dotenv.config();

const app = express();
const PORT = parseInt(process.env.PORT || '3000');

// Middleware
const ORIGENES_PERMITIDOS = [
  // Dominio oficial — Secretaría de Agricultura
  'https://maiz.agricultura.gob.mx', 'https://apimaiz.agricultura.gob.mx',
  // Dominio anterior (en transición — redirige a agricultura.gob.mx)
  'https://maiz.geodatos.com.mx', 'https://bodega.geodatos.com.mx',
];
// Desarrollo: permitir el frontend corrido localmente desde CUALQUIER dispositivo
// y puerto — localhost/127.0.0.1 y direcciones de red local (LAN): 10.x, 172.16-31.x,
// 192.168.x. Así un celular u otra laptop pueden abrir el frontend local (http://IP:5174)
// apuntando a esta API sin levantar el backend localmente.
const ES_RED_LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1|10(\.\d{1,3}){3}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2}|192\.168(\.\d{1,3}){2})(:\d+)?$/;

app.disable('x-powered-by');

// Cabeceras de seguridad HTTP (Hallazgo 7)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
  res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=()');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(cors({
  origin: (origin, cb) => {
    // Sin origin (curl, health checks, apps móviles) → permitir
    if (!origin) return cb(null, true);
    if (ORIGENES_PERMITIDOS.includes(origin) || ES_RED_LOCAL.test(origin)) return cb(null, true);
    return cb(null, false);
  },
  credentials: true,
}));

// Rate limiting global (Hallazgo 1) — mitiga abuso/DoS de capa 7 a nivel de aplicación.
// Se complementa con limit_req/limit_conn en nginx.
app.use(rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes. Intenta de nuevo en un momento.' },
}));

app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ limit: '100mb', extended: true }));

// Errores de parseo de JSON malformado → respuesta genérica, sin stack trace (Hallazgo 6)
app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    res.status(400).json({ error: 'Cuerpo de la solicitud inválido.' });
    return;
  }
  next(err);
});

// Solo los adjuntos del chat son públicos; las fotos de verificación se sirven con sesión en /api/fotos-verificacion.
const UPLOADS_DIR = process.env.NODE_ENV === 'production'
  ? '/var/www/Simulador/uploads'
  : path.join(__dirname, '../../uploads');
app.use('/uploads/chat', express.static(path.join(UPLOADS_DIR, 'chat')));

// Rutas
app.use('/api/auth', authRoutes);
app.use('/api/bodegas', bodegasRoutes);
app.use('/api/mis-bodegas', misBodegasRoutes);
app.use('/api/mis-inventarios', misInventariosRoutes);
app.use('/api/precios-maiz', preciosMaizRoutes);
// DESACTIVADO 2026-09-21 — CRIT-01 (auditoría seguridad). POST /api/producers
// y GET /api/producers/:curp eran accesibles por cualquier técnico
// autenticado sin verificación de propiedad (IDOR) y ningún cliente activo
// los usa — el flujo real de alta de productor vive en
// backend/src/routes/tecnico.ts (registro-alterno) y
// backend/src/routes/productor.ts (registro-nuevo). Router entero fuera.
// app.use('/api/producers', producersRoutes);
// ups.ts sigue montado porque GET /api/ups/geometrias es público, sin PII,
// y lo usa el mapa de dibujo de parcelas (DibujarPoligonoUP,
// ParcelasExistentesLayer). Los demás handlers de ups.ts (POST /, GET /,
// GET /:up_id, PATCH /:up_id) quedaron comentados dentro del propio archivo
// por el mismo motivo — ver ups.ts.
app.use('/api/ups', upsRoutes);
app.use('/api', cyclesRoutes);
app.use('/api/catalogos-productor', catalogosProductorRoutes);
app.use('/api/seguimiento', seguimientoRoutes);
app.use('/api/alertas', alertasRoutes);
app.use('/api/infraestructura', infraestructuraRoutes);
app.use('/api/publico', publicoRoutes);
app.use('/api/precios', preciosRoutes);
app.use('/api/precios', preciosSistemaRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/admin', adminMercadoRoutes);
app.use('/api/admin/permisos', adminPermisosRoutes);
app.use('/api/mis-ups', misUpsRoutes);
app.use('/api/mis-productores', misProductoresRoutes);
app.use('/api/home', homeRoutes);
app.use('/api/dashboard/admin', dashboardAdminRoutes);
app.use('/api/bodeguero', bodegueroRoutes);
app.use('/api/senales-compra', senalesCompraRoutes);
app.use('/api/propuestas', propuestasRoutes);
app.use('/api/filtros-guardados', filtrosGuardadosRoutes);
app.use('/api/transacciones', transaccionesRoutes);
app.use('/api/tarifario', tarifarioRoutes);
app.use('/api/cat-conceptos-servicio', catConceptosRoutes);
app.use('/api/ventanillas', ventanillasRoutes);
app.use('/api/oferta', ofertaRoutes);
app.use('/api/productores', productoresRoutes);
app.use('/api/productor/disponibilidad', disponibilidadRoutes);
app.use('/api/productor', productorRoutes);
app.use('/api/fotos-verificacion', fotosVerificacionRoutes);
app.use('/api/tecnico', tecnicoRoutes);
app.use('/api/frijol/mapas', frijolMapasRoutes);   // mapas sin conexión de Frijol (antes de /api/frijol)
app.use('/api/frijol', frijolRoutes);
app.use('/api/admin/tecnicos', adminTecnicosRoutes);
app.use('/api/admin/frijol', adminFrijolRoutes);
app.use('/api/solicitudes-cambio', solicitudesCambioRoutes);
app.use('/api/admin/solicitudes-cambio', adminSolicitudesRoutes);
app.use('/api/admin/insumos', insumosAdminRoutes);
app.use('/api/senasica', senasicaRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/admin/chats', adminChatRouter);
app.use('/api/admin/exportar-bd', exportarBdRoutes);

// Health check — respuesta mínima hacia el público (Hallazgo 8): no revela
// estado interno de la base de datos ni dependencias.
app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'error' });
  }
});

// 404 — cualquier ruta no reconocida
app.use((_req, res) => {
  res.status(404).json({ error: 'Recurso no encontrado' });
});

// Manejador global de errores (Hallazgo 6) — SIEMPRE al final. Nunca expone
// stack trace ni rutas internas al cliente; el detalle solo va a logs
// internos del proceso (stdout/PM2).
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Error no controlado:', err);
  if (res.headersSent) return;
  res.status(err?.status || 500).json({ error: 'Error interno del servidor' });
});

// Carga el catálogo de tablas de la capa de compatibilidad de la API (3 intentos); sin él las claves JSON saldrían con nombres nuevos.
async function cargarCompatibilidadConReintentos(): Promise<void> {
  for (let intento = 1; ; intento++) {
    try { await cargarTablasCompatibilidad(pool); return; }
    catch (e) { if (intento >= 3) throw e; await new Promise(r => setTimeout(r, 2000)); }
  }
}

// Iniciar servidor
cargarCompatibilidadConReintentos().then(() => app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
  console.log(`📦 API disponible en http://localhost:${PORT}/api`);
  postgisDisponible(); // H4 (auditoría Fase 3): log del estado real de PostGIS al arrancar
  // Tareas programadas (precios, notificaciones diarias de bodegas). En el ambiente de pruebas se apagan
  // con JOBS_ENABLED=false para que una copia de datos reales no genere avisos ni mueva datos.
  if (process.env.JOBS_ENABLED === 'false') {
    console.log('⏸️  Tareas programadas desactivadas (JOBS_ENABLED=false)');
  } else {
    scheduleBodegaDailyJobs();
    schedulePreciosCron();
    scheduleFrijolVerificacion();
    scheduleSolicitudesVencimiento();
  }
}), e => { console.error('[compatibilidadApi] no se pudo cargar el catálogo de tablas; el servidor no arranca para no devolver claves incorrectas:', (e as Error).message); process.exit(1); });

export default app;

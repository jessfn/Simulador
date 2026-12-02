import { createBrowserRouter, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { usePermisosStore } from './store/permisos';
import { Layout } from './components/Layout';
import { LayoutProductor } from './components/LayoutProductor';
import { LayoutTecnico } from './components/LayoutTecnico';
import { useAuthStore } from './store/auth';

import WelcomePage from './pages/WelcomePage';
import SimacHomePage from './pages/SimacHomePage';
import TitleManager from './components/TitleManager';
import { aRutaNueva } from './rutas';
import B01Login from './pages/B01Login';
import B02Register from './pages/B02Register';

// Productor — onboarding
import RegistroNuevoPage from './pages/auth/RegistroNuevoPage';
import LoginPinPage from './pages/auth/LoginPinPage';
import RecuperarNipPage from './pages/auth/RecuperarNipPage';
import RecuperarPasswordPage from './pages/auth/RecuperarPasswordPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
// Productor — páginas
import DashboardProductorPage from './pages/productor/DashboardProductorPage';
import DisponibilidadTipoPage from './pages/productor/DisponibilidadTipoPage';
import DisponibilidadVariedadPage from './pages/productor/DisponibilidadVariedadPage';
import DisponibilidadVolumenPage from './pages/productor/DisponibilidadVolumenPage';
import DisponibilidadConfirmPage from './pages/productor/DisponibilidadConfirmPage';
import MapaBodegasPage from './pages/productor/MapaBodegasPage';
import DetalleBodegaPage from './pages/productor/DetalleBodegaPage';
import CompletarUbicacionPage from './pages/productor/CompletarUbicacionPage';
import CicloProductivoPage from './pages/productor/CicloProductivoPage';
import PreciosProductorPage from './pages/productor/PreciosProductorPage';
import PropuestaVentaPage from './pages/productor/PropuestaVentaPage';
import MisPropuestasPage from './pages/productor/MisPropuestasPage';
import AgregarUPPage from './pages/productor/AgregarUPPage';
import ConfirmarTransaccionPage from './pages/productor/ConfirmarTransaccionPage';
import AlertasPage from './pages/productor/AlertasPage';
import IncentivosPage from './pages/productor/IncentivosPage';
import VentanillasPage from './pages/productor/VentanillasPage';
import EstadoSolicitudPage from './pages/productor/EstadoSolicitudPage';
import MiPerfilPage from './pages/productor/MiPerfilPage';
import B03SelectBodegas from './pages/B03SelectBodegas';
import B04Dashboard from './pages/B04Dashboard';
import B05MisBodegas from './pages/B05MisBodegas';
import B06BodegaDetalle from './pages/B06BodegaDetalle';
import B07Inventario from './pages/B07Inventario';
import B08Semaforo from './pages/B08Semaforo';
import B09PrecioCompra from './pages/B09PrecioCompra';
import B10Requerimiento from './pages/B10Requerimiento';
import B31PropuestasDisponibles from './pages/B31PropuestasDisponibles';
import B11OfertaTabla from './pages/B11OfertaTabla';
import B13Transaccion from './pages/B13Transaccion';
import B14HistorialTransacciones from './pages/B14HistorialTransacciones';
import B15Tarifario from './pages/B15Tarifario';
import B16ProponerConcepto from './pages/B16ProponerConcepto';
import B17MisVentanillas from './pages/B17MisVentanillas';
import B18AltaVentanilla from './pages/B18AltaVentanilla';
import B20Solicitudes from './pages/B20Solicitudes';
import B21DetalleSolicitud from './pages/B21DetalleSolicitud';
import MasPage from './pages/MasPage';
import B23Notificaciones from './pages/B23Notificaciones';
import B22PreciosMercado from './pages/B22PreciosMercado';
import B24PerfilBodega from './pages/B24PerfilBodega';
import B25ConfiguracionPage from './pages/B25ConfiguracionPage';
import B26DetalleTransaccion from './pages/B26DetalleTransaccion';
import B27InteresadosSenal from './pages/B27InteresadosSenal';
import B28EditarBodega from './pages/B28EditarBodega';
import B29OnboardingBodeguero from './pages/B29OnboardingBodeguero';
import B30MisInteresesOferta from './pages/B30MisInteresesOferta';

// Panel Administrativo - Importaciones (Apple 2026)
import AdminShell from './components/admin/AdminShell';
import LoginAdminPage from './pages/admin/LoginAdminPage';
import DashboardAdminPage from './pages/admin/DashboardAdminPage';
import ProductoresAdminPage from './pages/admin/ProductoresAdminPage';
import ProductorDetalleAdminPage from './pages/admin/ProductorDetalleAdminPage';
import BodegasAdminPage from './pages/admin/BodegasAdminPage';
import BodegaDetalleAdminPage from './pages/admin/BodegaDetalleAdminPage';
import AlertasAdminPage from './pages/admin/AlertasAdminPage';
import ChatsAdminPage from './pages/admin/ChatsAdminPage';
import PreciosAdminPage from './pages/admin/PreciosAdminPage';
import RegistroAdminPage from './pages/admin/RegistroAdminPage';
import ProduccionAdminPage from './pages/admin/ProduccionAdminPage';
import MercadoAdminPage from './pages/admin/MercadoAdminPage';
import ConfiguracionAdminPage from './pages/admin/ConfiguracionAdminPage';
import AvisosPrivacidadAdminPage from './pages/admin/AvisosPrivacidadAdminPage';
import SenasicaAdminPage from './pages/admin/SenasicaAdminPage';
import PermisosAdminPage from './pages/admin/PermisosAdminPage';
import CambiarPasswordPage from './pages/admin/CambiarPasswordPage';
import MiPerfilAdminPage from './pages/admin/MiPerfilPage';
import ParcelasAdminPage from './pages/admin/ParcelasAdminPage';
import TecnicosAdminPage from './pages/admin/TecnicosAdminPage';
import FrijolAdminPage from './pages/admin/frijol/FrijolAdminPage';
import FrijolProductorAdminPage from './pages/admin/frijol/FrijolProductorAdminPage';
import InsumosAdminPage from './pages/admin/InsumosAdminPage';

// Técnicos ECA — Importaciones
import LoginTecnicoPage from './pages/tecnico/LoginTecnicoPage';
import FrijolEntradaPage from './pages/FrijolEntradaPage';
import FrijolTableroPage from './pages/frijol/FrijolTableroPage';
import ElegirProgramaPage from './pages/frijol/ElegirProgramaPage';
import FrijolPerfilPage from './pages/frijol/FrijolPerfilPage';
import MapasSinConexionPage from './pages/frijol/mapas/MapasSinConexionPage';
import NuevoRegistroPage from './pages/frijol/NuevoRegistroPage';
import RegistrosPage from './pages/frijol/RegistrosPage';
import DetalleProductorFrijolPage from './pages/frijol/DetalleProductorFrijolPage';
import SolicitudesFrijolPage from './pages/frijol/SolicitudesFrijolPage';
import SolicitudesTecnicoPage from './pages/tecnico/SolicitudesTecnicoPage';
import SolicitudesCambioAdminPage from './pages/admin/solicitudes/SolicitudesCambioAdminPage';
import { destinoTecnico, tienePrograma, PROGRAMA_FRIJOL, PROGRAMA_MAIZ } from './utils/tecnicoDestino';
import DashboardTecnicoPage from './pages/tecnico/DashboardTecnicoPage';
import BuscarProductorPage from './pages/tecnico/BuscarProductorPage';
import DatosProductorPage from './pages/tecnico/DatosProductorPage';
import AgregarUPTecnicoPage from './pages/tecnico/AgregarUPTecnicoPage';
import DetalleProductorTecnicoPage from './pages/tecnico/DetalleProductorTecnicoPage';
import CicloTecnicoPage from './pages/tecnico/CicloTecnicoPage';
import EncuestaInsumosTecnicoPage from './pages/tecnico/EncuestaInsumosTecnicoPage';
import PerfilTecnicoPage from './pages/tecnico/PerfilTecnicoPage';
import ErrorDePantallaAdmin from './components/admin/ErrorDePantallaAdmin';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore();
  return isAuthenticated ? <>{children}</> : <Navigate to="/maiz/bodega/login" replace />;
}

function isAdminPanelUser(user: any) {
  return user?.rol === 'admin' || user?.rol === 'responsable' ||
    (user?.rol === 'user' && user?.es_panel_usuario === true);
}

function GuestOnly({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user } = useAuthStore();
  if (isAuthenticated) {
    if (user?.rol === 'productor') return <Navigate to="/maiz/productor" replace />;
    if (isAdminPanelUser(user)) return <Navigate to="/maiz/admin" replace />;
    if (user?.rol === 'capturista') return <Navigate to={destinoTecnico(user.programas)} replace />;
    return <Navigate to="/maiz/bodega/dashboard" replace />;
  }
  return <>{children}</>;
}

function RequireCapturista({ children, programa, ruta = 'maiz' }: { children: React.ReactNode; programa?: string; ruta?: 'maiz' | 'frijol' }) {
  const { isAuthenticated, user } = useAuthStore();
  const location = useLocation();
  const login = ruta === 'frijol' ? '/frijol/tecnico/login' : '/maiz/tecnico/login';
  if (!isAuthenticated) return <Navigate to={login} replace />;
  if (user?.rol !== 'capturista') return <Navigate to="/maiz/bodega/login" replace />;
  // Un técnico sin el programa de esta sección va a la que sí tiene.
  if (programa && !tienePrograma(user?.programas, programa)) return <Navigate to={destinoTecnico(user?.programas)} replace />;
  // CRIT-05 (auditoría seguridad 2026-09-21): un técnico con contraseña temporal debe cambiarla
  // antes de usar el sistema; solo se permite su perfil (ahí está el formulario de cambio).
  const perfil = ruta === 'frijol' ? '/frijol/tecnico/perfil' : '/maiz/tecnico/perfil';
  if (user?.debe_cambiar_pass && location.pathname !== perfil) {
    return <Navigate to={perfil} replace />;
  }
  return <>{children}</>;
}

const BASE_ESTADO_REGISTRO = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

// Rutas del propio flujo de completar registro: siempre accesibles aunque
// falte ubicación o ciclo (si no, nadie podría completarlos — ticket 05,
// "evitar bloqueo circular").
const RUTAS_COMPLETAR_REGISTRO = ['/maiz/productor/ubicacion', '/maiz/productor/ciclo', '/maiz/productor/ups/nueva'];

interface EstadoRegistroProductor {
  requiere_ubicacion: boolean;
  requiere_ciclo: boolean;
  siguiente_paso: 'ubicacion' | 'ciclo' | 'ninguno';
}

// Ciclo obligatorio al iniciar sesión (Ticket 05): consulta el estado real
// del servidor al entrar a cualquier ruta de productor y, si falta ubicación
// o ciclo, redirige — sin excepción por localStorage, parámetro de URL o
// state de navegación. Nunca autoriza mientras el servicio de estado falla.
function RequireProductor({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user, token, logout } = useAuthStore();
  const location = useLocation();
  const [estado, setEstado] = useState<EstadoRegistroProductor | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorEstado, setErrorEstado] = useState(false);
  const [reintento, setReintento] = useState(0);

  useEffect(() => {
    // Si no aplica (no autenticado o no es productor), este componente ya
    // redirige antes de leer `cargando` — no hace falta tocar el estado.
    if (!isAuthenticated || user?.rol !== 'productor') return;
    let cancelado = false;
    setErrorEstado(false);
    fetch(`${BASE_ESTADO_REGISTRO}/productor/estado-registro`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => { if (!r.ok) throw new Error('estado-registro'); return r.json(); })
      .then(d => { if (!cancelado) { setEstado(d); setCargando(false); } })
      .catch(() => { if (!cancelado) { setErrorEstado(true); setCargando(false); } });
    return () => { cancelado = true; };
    // Se re-consulta en cada navegación dentro de /productor (no solo al
    // rehidratar sesión/login) para no depender de una caché obsoleta —
    // p.ej. al volver de /productor/ciclo justo después de completarlo. La
    // pantalla de "Verificando…" solo se muestra en la primera carga
    // (`cargando` no se reactiva en revalidaciones posteriores).
  }, [isAuthenticated, user?.rol, token, reintento, location.pathname]);

  if (!isAuthenticated) return <Navigate to="/maiz/productor/login" replace />;
  if (user?.rol !== 'productor') return <Navigate to="/maiz/bodega/dashboard" replace />;

  if (cargando) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0b271a] text-white/70 text-sm gap-2">
        Verificando tu registro…
      </div>
    );
  }

  if (errorEstado) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#0b271a] text-white gap-4 px-6 text-center">
        <p className="text-sm text-white/70">No se pudo verificar el estado de tu registro. Intenta de nuevo.</p>
        <div className="flex gap-3">
          <button onClick={() => setReintento(n => n + 1)} className="px-4 py-2 rounded-xl bg-white text-[#0b271a] font-semibold text-sm">Reintentar</button>
          <button onClick={() => logout()} className="px-4 py-2 rounded-xl bg-white/10 text-white font-semibold text-sm">Cerrar sesión</button>
        </div>
      </div>
    );
  }

  const enRutaLibre = RUTAS_COMPLETAR_REGISTRO.includes(location.pathname);
  if (estado && !enRutaLibre) {
    if (estado.requiere_ubicacion) return <Navigate to="/maiz/productor/ubicacion" replace />;
    if (estado.requiere_ciclo) return <Navigate to="/maiz/productor/ciclo" replace />;
  }

  return <>{children}</>;
}

function RequireBodeguero({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/maiz/bodega/login" replace />;
  if (user?.rol === 'productor') return <Navigate to="/maiz/productor" replace />;
  if (user?.rol === 'capturista') return <Navigate to="/maiz/tecnico" replace />;
  return <>{children}</>;
}

function ProtectedLayout({ children }: { children: React.ReactNode }) {
  return <RequireBodeguero><Layout>{children}</Layout></RequireBodeguero>;
}

// Bloquea "Precios de mercado" para bodegas incluso por URL directa (no basta
// con quitar el enlace del menú "Más"): mostraba el precio promedio entre
// bodegas competidoras, lo cual facilita que se alineen o anticipen precios
// entre sí — señalado por COFECE. Redirige a /dashboard en vez de a
// /admin/login (el usuario ya está autenticado como bodeguero, no tiene
// sentido mandarlo al login de admin). Ver plan de rediseño (Fase 0, punto 2).
function BloquearPreciosMercadoParaBodega({ children }: { children: React.ReactNode }) {
  const { user } = useAuthStore();
  if (!isAdminPanelUser(user)) return <Navigate to="/maiz/bodega/dashboard" replace />;
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/maiz/admin/login" replace />;
  if (!isAdminPanelUser(user)) return <Navigate to="/maiz/admin/login" replace />;
  return <>{children}</>;
}

/** Orden de vistas del panel admin — usado para hallar la primera disponible para un OREF. */
const ORDEN_VISTAS = ['resumen', 'productores', 'parcelas', 'bodegas', 'tecnicos', 'frijol', 'alertas', 'precios', 'produccion', 'mercado', 'senasica', 'avisos-privacidad'];

function rutaDeVista(vista: string): string {
  return vista === 'resumen' ? '/maiz/admin' : `/maiz/admin/${vista}`;
}

/** Bloquea acceso a rutas admin si el usuario OREF no tiene permiso de ver esa vista. */
function RequireVista({ vista, soloAdmin, children }: { vista?: string; soloAdmin?: boolean; children: React.ReactNode }) {
  const { user } = useAuthStore();
  const { puedeVerVista, permisosTotal, cargados } = usePermisosStore();
  const esAdminOResponsable = user?.rol === 'admin' || user?.rol === 'responsable';

  // Al recargar la página los permisos llegan después del primer render; se espera para no redirigir de más.
  if (!esAdminOResponsable && !cargados) return null;

  if (soloAdmin && !esAdminOResponsable) {
    const primera = permisosTotal ? 'resumen' : ORDEN_VISTAS.find(v => puedeVerVista(v));
    return <Navigate to={primera ? rutaDeVista(primera) : '/maiz/admin/perfil'} replace />;
  }
  // Admin y responsable tienen permiso total desde el primer render (el store lo marca un instante después).
  if (vista && !esAdminOResponsable && !permisosTotal && !puedeVerVista(vista)) {
    const primera = ORDEN_VISTAS.find(v => v !== vista && puedeVerVista(v));
    return <Navigate to={primera ? rutaDeVista(primera) : '/maiz/admin/perfil'} replace />;
  }
  return <>{children}</>;
}

function SmartRedirect() {
  const { isAuthenticated, user } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/" replace />;
  if (user?.rol === 'productor') return <Navigate to="/maiz/productor" replace />;
  if (user?.rol === 'capturista') return <Navigate to="/maiz/tecnico" replace />;
  if (isAdminPanelUser(user)) return <Navigate to="/maiz/admin" replace />;
  return <Navigate to="/maiz/bodega/dashboard" replace />;
}

/** Rutas anteriores -> actuales; lo desconocido regresa al inicio correcto según la sesión. */
function RutaDesconocida() {
  const { pathname, search, hash } = useLocation();
  const destino = aRutaNueva(pathname + search + hash);
  if (destino && destino !== pathname + search + hash) return <Navigate to={destino} replace />;
  if (pathname.startsWith('/maiz')) return <Navigate to="/maiz" replace />;
  return <SmartRedirect />;
}

function RootShell() {
  return (<>
    <TitleManager />
    {import.meta.env.VITE_AMBIENTE === 'pruebas' && (
      <div style={{ position: 'fixed', top: 0, left: '50%', transform: 'translateX(-50%)', zIndex: 99999, background: '#b45309', color: '#fff', font: '700 8.5px/1 system-ui,sans-serif', letterSpacing: '.12em', padding: '2px 10px', borderRadius: '0 0 6px 6px', pointerEvents: 'none', opacity: 0.92 }}>
        AMBIENTE DE PRUEBAS
      </div>
    )}
    <Outlet />
  </>);
}

export const router = createBrowserRouter([{
  element: <RootShell />,
  children: [
  { path: '/', element: <GuestOnly><SimacHomePage /></GuestOnly> },
  { path: '/maiz', element: <GuestOnly><WelcomePage /></GuestOnly> },
  { path: '/maiz/bodega/login', element: <GuestOnly><B01Login /></GuestOnly> },
  { path: '/maiz/bodega/registro', element: <GuestOnly><B02Register /></GuestOnly> },
  { path: '/maiz/bodega/seleccionar', element: <RequireAuth><B03SelectBodegas /></RequireAuth> },
  {
    path: '/maiz/bodega/dashboard',
    element: <ProtectedLayout><B04Dashboard /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/mis-bodegas',
    element: <ProtectedLayout><B05MisBodegas /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/mis-bodegas/:id',
    element: <ProtectedLayout><B06BodegaDetalle /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/mis-bodegas/:id/semaforo',
    element: <ProtectedLayout><B08Semaforo /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/mis-bodegas/:id/editar',
    element: <ProtectedLayout><B28EditarBodega /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/onboarding',
    element: <ProtectedLayout><B29OnboardingBodeguero /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/inventario',
    element: <ProtectedLayout><B07Inventario /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/precio-diario',
    element: <ProtectedLayout><B09PrecioCompra /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/senales/nueva',
    element: <ProtectedLayout><B10Requerimiento /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/requerimientos',
    element: <ProtectedLayout><B10Requerimiento /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/oferta',
    element: <ProtectedLayout><B11OfertaTabla /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/propuestas-disponibles',
    element: <ProtectedLayout><B31PropuestasDisponibles /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/oferta/mis-intereses',
    element: <ProtectedLayout><B30MisInteresesOferta /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/transacciones',
    element: <ProtectedLayout><B14HistorialTransacciones /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/transacciones/nueva',
    element: <ProtectedLayout><B13Transaccion /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/transacciones/:id',
    element: <ProtectedLayout><B26DetalleTransaccion /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/senales/:id/interesados',
    element: <ProtectedLayout><B27InteresadosSenal /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/tarifario',
    element: <ProtectedLayout><B15Tarifario /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/tarifario/proponer',
    element: <ProtectedLayout><B16ProponerConcepto /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/ventanillas',
    element: <ProtectedLayout><B17MisVentanillas /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/ventanillas/nueva',
    element: <ProtectedLayout><B18AltaVentanilla /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/ventanillas/:id/solicitudes',
    element: <ProtectedLayout><B20Solicitudes /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/ventanillas/:id/solicitudes/:sid',
    element: <ProtectedLayout><B21DetalleSolicitud /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/mas',
    element: <ProtectedLayout><MasPage /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/precios-mercado',
    element: <RequireAuth><BloquearPreciosMercadoParaBodega><B22PreciosMercado /></BloquearPreciosMercadoParaBodega></RequireAuth>,
  },
  {
    path: '/maiz/bodega/notificaciones',
    element: <ProtectedLayout><B23Notificaciones /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/perfil',
    element: <ProtectedLayout><B24PerfilBodega /></ProtectedLayout>,
  },
  {
    path: '/maiz/bodega/configuracion',
    element: <ProtectedLayout><B25ConfiguracionPage /></ProtectedLayout>,
  },
  // Onboarding productor (sin auth)
  { path: '/maiz/productor/registro', element: <RegistroNuevoPage /> },
  { path: '/maiz/productor/login', element: <LoginPinPage /> },
  { path: '/maiz/productor/recuperar-nip', element: <RecuperarNipPage /> },
  { path: '/maiz/recuperar-password', element: <RecuperarPasswordPage /> },
  { path: '/maiz/reset-password/:token', element: <ResetPasswordPage /> },

  // Rutas del productor (requieren auth + rol productor)
  {
    path: '/maiz/productor',
    element: <RequireProductor><LayoutProductor><Outlet /></LayoutProductor></RequireProductor>,
    children: [
      { index: true, element: <DashboardProductorPage /> },
      { path: 'disponibilidad/tipo', element: <DisponibilidadTipoPage /> },
      { path: 'disponibilidad/variedad', element: <DisponibilidadVariedadPage /> },
      { path: 'disponibilidad/volumen', element: <DisponibilidadVolumenPage /> },
      { path: 'disponibilidad/confirmar', element: <DisponibilidadConfirmPage /> },
      { path: 'mapa', element: <MapaBodegasPage /> },
      { path: 'mapa/bodega/:id', element: <DetalleBodegaPage /> },
      { path: 'ubicacion', element: <CompletarUbicacionPage /> },
      { path: 'ciclo', element: <CicloProductivoPage /> },
      { path: 'precios', element: <PreciosProductorPage /> },
      { path: 'propuesta-venta', element: <PropuestaVentaPage /> },
      { path: 'mis-propuestas', element: <MisPropuestasPage /> },
      { path: 'ups/nueva', element: <AgregarUPPage /> },
      { path: 'transaccion/:id/confirmar', element: <ConfirmarTransaccionPage /> },
      { path: 'alertas', element: <AlertasPage /> },
      { path: 'incentivos', element: <IncentivosPage /> },
      { path: 'ventanillas', element: <VentanillasPage /> },
      { path: 'solicitud/:id', element: <EstadoSolicitudPage /> },
      { path: 'mis-solicitudes', element: <EstadoSolicitudPage /> },
      { path: 'perfil', element: <MiPerfilPage /> },
    ],
  },

  // Rutas de Técnicos ECA (registro alterno de productores en campo)
  { path: '/maiz/tecnico/login', element: <GuestOnly><LoginTecnicoPage /></GuestOnly> },
  // Frijol: entrada pública y área del técnico (solo con el programa frijol_afb)
  { path: '/frijol', element: <GuestOnly><FrijolEntradaPage /></GuestOnly> },
  { path: '/frijol/tecnico/login', element: <GuestOnly><LoginTecnicoPage cultivo="frijol" /></GuestOnly> },
  { path: '/tecnico/elegir', element: <RequireCapturista><ElegirProgramaPage /></RequireCapturista> },
  {
    path: '/frijol/tecnico',
    element: <RequireCapturista ruta="frijol" programa={PROGRAMA_FRIJOL}><LayoutTecnico><Outlet /></LayoutTecnico></RequireCapturista>,
    children: [
      { index: true, element: <FrijolTableroPage /> },
      { path: 'nuevo', element: <NuevoRegistroPage /> },
      { path: 'nuevo/:id', element: <NuevoRegistroPage /> },
      { path: 'registros', element: <RegistrosPage /> },
      { path: 'productor/:id', element: <DetalleProductorFrijolPage /> },
      { path: 'solicitudes', element: <SolicitudesFrijolPage /> },
      { path: 'perfil', element: <FrijolPerfilPage /> },
      { path: 'mapas', element: <MapasSinConexionPage /> },
    ],
  },
  {
    path: '/maiz/tecnico',
    element: <RequireCapturista programa={PROGRAMA_MAIZ}><LayoutTecnico><Outlet /></LayoutTecnico></RequireCapturista>,
    children: [
      { index: true, element: <DashboardTecnicoPage /> },
      { path: 'registrar', element: <BuscarProductorPage /> },
      { path: 'registrar/:curp/datos', element: <DatosProductorPage /> },
      { path: 'registrar/:curp/up', element: <AgregarUPTecnicoPage /> },
      { path: 'productor/:id', element: <DetalleProductorTecnicoPage /> },
      { path: 'solicitudes', element: <SolicitudesTecnicoPage /> },
      { path: 'productor/:id/up/nueva', element: <AgregarUPTecnicoPage /> },
      { path: 'productor/:id/ciclo', element: <CicloTecnicoPage /> },
      { path: 'productor/:id/encuesta', element: <EncuestaInsumosTecnicoPage /> },
      { path: 'perfil', element: <PerfilTecnicoPage /> },
    ],
  },

  // Rutas administrativas (guardián Apple 2026)
  { path: '/maiz/admin/login', element: <LoginAdminPage /> },
  { path: '/maiz/admin/registro', element: <RegistroAdminPage /> },
  {
    path: '/maiz/admin',
    element: <RequireAdmin><AdminShell><Outlet /></AdminShell></RequireAdmin>,
    children: [{ errorElement: <ErrorDePantallaAdmin />, children: [
      { index: true, element: <RequireVista vista="resumen"><DashboardAdminPage /></RequireVista> },
      { path: 'productores',    element: <RequireVista vista="productores"><ProductoresAdminPage /></RequireVista> },
      { path: 'productores/:id',element: <RequireVista vista="productores"><ProductorDetalleAdminPage /></RequireVista> },
      { path: 'parcelas',       element: <RequireVista vista="parcelas"><ParcelasAdminPage /></RequireVista> },
      { path: 'bodegas',        element: <RequireVista vista="bodegas"><BodegasAdminPage /></RequireVista> },
      { path: 'bodegas/:id',    element: <RequireVista vista="bodegas"><BodegaDetalleAdminPage /></RequireVista> },
      { path: 'tecnicos',       element: <RequireVista vista="tecnicos"><TecnicosAdminPage /></RequireVista> },
      { path: 'frijol',         element: <RequireVista vista="frijol"><FrijolAdminPage /></RequireVista> },
      { path: 'frijol/productor/:id', element: <RequireVista vista="frijol"><FrijolProductorAdminPage /></RequireVista> },
      { path: 'insumos',        element: <RequireVista vista="insumos"><InsumosAdminPage /></RequireVista> },
      { path: 'solicitudes-cambio', element: <RequireVista vista="solicitudes_cambio"><SolicitudesCambioAdminPage /></RequireVista> },
      { path: 'alertas',        element: <RequireVista vista="alertas"><AlertasAdminPage /></RequireVista> },
      { path: 'chats',          element: <RequireVista vista="chats_ayuda"><ChatsAdminPage /></RequireVista> },
      { path: 'precios',        element: <RequireVista vista="precios"><PreciosAdminPage /></RequireVista> },
      { path: 'produccion',     element: <RequireVista vista="produccion"><ProduccionAdminPage /></RequireVista> },
      { path: 'mercado',        element: <RequireVista vista="mercado"><MercadoAdminPage /></RequireVista> },
      { path: 'configuracion',  element: <RequireVista soloAdmin><ConfiguracionAdminPage /></RequireVista> },
      { path: 'avisos-privacidad', element: <RequireVista vista="avisos-privacidad"><AvisosPrivacidadAdminPage /></RequireVista> },
      { path: 'senasica',       element: <RequireVista vista="senasica"><SenasicaAdminPage /></RequireVista> },
      { path: 'permisos',       element: <RequireVista soloAdmin><PermisosAdminPage /></RequireVista> },
      { path: 'cambiar-password', element: <CambiarPasswordPage /> },
      { path: 'perfil',         element: <MiPerfilAdminPage /> },
    ] }],
  },

  { path: '*', element: <RutaDesconocida /> },
  ],
}]);

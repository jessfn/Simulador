import type { Manifiesto } from '../pages/frijol/mapas/tipos';

const BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

function getToken(): string | null {
  // Primary: directly stored key
  const direct = localStorage.getItem('simac_token');
  if (direct) return direct;
  // Fallback: from zustand persisted state (in case simac_token was cleared)
  try {
    const persisted = JSON.parse(localStorage.getItem('simac-auth') || '{}');
    const t = persisted?.state?.token as string | undefined;
    if (t) {
      // Re-sync the direct key so future calls are faster
      localStorage.setItem('simac_token', t);
      return t;
    }
  } catch { /* ignore */ }
  return null;
}

function handle401(): void {
  let loginPath = '/maiz/bodega/login';
  try {
    const persisted = JSON.parse(localStorage.getItem('simac-auth') || '{}');
    const rol = persisted?.state?.user?.rol as string | undefined;
    const esPanelUsuario = persisted?.state?.user?.es_panel_usuario as boolean | undefined;
    if (rol === 'productor') loginPath = '/maiz/productor/login';
    else if (rol === 'capturista') loginPath = window.location.pathname.startsWith('/frijol') ? '/frijol/tecnico/login' : '/maiz/tecnico/login';
    else if (rol === 'admin' || rol === 'responsable' || (rol === 'user' && esPanelUsuario)) loginPath = '/maiz/admin/login';
  } catch { /* ignore */ }
  localStorage.removeItem('simac_token');
  localStorage.removeItem('simac-auth');
  window.location.href = loginPath;
}

async function request<T = any>(path: string, opts: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(opts.headers as Record<string, string>),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { ...opts, headers });
  } catch {
    throw new Error('SIN_CONEXION');
  }

  if (res.status === 401 && !path.startsWith('/auth/')) {
    handle401();
    throw new Error('Sesión expirada. Por favor inicia sesión nuevamente.');
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    const e: any = new Error(err.error || `HTTP ${res.status}`);
    e.codigo = err.codigo;
    e.campo = err.campo;
    e.status = res.status;
    e.datos = err;   // cuerpo completo (algunos errores traen más datos, p. ej. el valor actual en una solicitud)
    throw e;
  }
  return res.json();
}

/**
 * Fetch crudo autenticado para páginas que necesitan el Response directo
 * (ej. Promise.allSettled con múltiples endpoints). A diferencia de un
 * fetch() manual, detecta caída del backend (SIN_CONEXION) y sesión
 * expirada (401 -> logout automático) de forma centralizada.
 */
export async function apiFetch(path: string, opts: RequestInit = {}): Promise<Response> {
  const token = getToken();
  const headers: Record<string, string> = { ...(opts.headers as Record<string, string>) };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { ...opts, headers });
  } catch {
    throw new Error('SIN_CONEXION');
  }

  if (res.status === 401 && !path.startsWith('/auth/')) {
    handle401();
    throw new Error('SESION_EXPIRADA');
  }

  return res;
}

export { BASE };

export const api = {
  auth: {
    login: (email: string, password: string, contexto?: 'admin' | 'bodega') =>
      request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password, contexto }) }),
    registro: (data: any) =>
      request('/auth/registro', { method: 'POST', body: JSON.stringify(data) }),
    perfil: () => request('/auth/perfil'),
    states: () => request('/auth/states'),
    municipalities: (state_id: string) => request(`/auth/municipalities?state_id=${state_id}`),
  },
  bodegas: {
    list: (params?: { q?: string; estado?: string; municipio?: string }) => {
      const qs = new URLSearchParams(params as any).toString();
      return request(`/bodegas${qs ? '?' + qs : ''}`);
    },
    get: (id: number) => request(`/bodegas/${id}`),
    semaforo: (id: number, semaforo: string) =>
      request(`/bodegas/${id}/semaforo`, { method: 'PATCH', body: JSON.stringify({ semaforo }) }),
    create: (data: Record<string, unknown>) =>
      request('/bodegas', { method: 'POST', body: JSON.stringify(data) }),
    capacidad: (id: number, capacidad_ton: number) =>
      request(`/bodegas/${id}/capacidad`, { method: 'PATCH', body: JSON.stringify({ capacidad_ton }) }),
  },
  bodeguero: {
    solicitar: (bodega_id: number) =>
      request('/bodeguero/bodegas/solicitar', { method: 'POST', body: JSON.stringify({ bodega_id }) }),
    misBodegas: () => request('/bodeguero/mis-bodegas'),
    misBodegasEstatus: () => request('/bodeguero/mis-bodegas-estatus'),
    editarBodega: (id: number | string, data: { horario?: string; telefono_contacto?: string; observaciones?: string }) =>
      request(`/bodeguero/bodegas/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  },
  infraestructura: {
    get: (id: number) => request(`/infraestructura/${id}`),
    inventario: (id: number, data: any) =>
      request(`/infraestructura/${id}/inventario`, { method: 'POST', body: JSON.stringify(data) }),
    precios: (id: number) => request(`/infraestructura/${id}/precios`),
    publicarPrecio: (id: number, data: any) =>
      request(`/infraestructura/${id}/precios`, { method: 'POST', body: JSON.stringify(data) }),
    contactos: (id: number) => request(`/infraestructura/${id}/contactos`),
    agregarContacto: (id: number, data: any) =>
      request(`/infraestructura/${id}/contactos`, { method: 'POST', body: JSON.stringify(data) }),
    eliminarContacto: (id: number, cid: number) =>
      request(`/infraestructura/${id}/contactos/${cid}`, { method: 'DELETE' }),
  },
  senales: {
    list: (params?: { bodega_id?: number; tipo_maiz?: string }) => {
      const qs = new URLSearchParams(params as any).toString();
      return request(`/senales-compra${qs ? '?' + qs : ''}`);
    },
    create: (data: any) =>
      request('/senales-compra', { method: 'POST', body: JSON.stringify(data) }),
    cancel: (id: number) =>
      request(`/senales-compra/${id}`, { method: 'DELETE' }),
    interes: (id: number) =>
      request(`/senales-compra/${id}/interes`, { method: 'POST' }),
    interesados: (id: number | string) =>
      request(`/senales-compra/${id}/interesados`),
  },
  transacciones: {
    list: (params?: any) => {
      const qs = new URLSearchParams(params).toString();
      return request(`/transacciones${qs ? '?' + qs : ''}`);
    },
    get: (id: number | string) => request(`/transacciones/${id}`),
    create: (data: any) =>
      request('/transacciones', { method: 'POST', body: JSON.stringify(data) }),
    confirmar: (id: number, confirmacion: string) =>
      request(`/transacciones/${id}/confirmar`, { method: 'PATCH', body: JSON.stringify({ confirmacion }) }),
  },
  tarifario: {
    get: (bodegaId: number) => request(`/tarifario/${bodegaId}`),
    create: (bodegaId: number, data: any) =>
      request(`/tarifario/${bodegaId}`, { method: 'POST', body: JSON.stringify(data) }),
    update: (bodegaId: number, tarifaId: number, data: any) =>
      request(`/tarifario/${bodegaId}/${tarifaId}`, { method: 'PUT', body: JSON.stringify(data) }),
  },
  conceptos: {
    list: () => request('/cat-conceptos-servicio'),
    proponer: (data: any) =>
      request('/cat-conceptos-servicio/proponer', { method: 'POST', body: JSON.stringify(data) }),
  },
  ventanillas: {
    list: () => request('/ventanillas'),
    create: (data: any) =>
      request('/ventanillas', { method: 'POST', body: JSON.stringify(data) }),
    apoyos: (id: number) => request(`/ventanillas/${id}/apoyos`),
    crearApoyo: (id: number, data: any) =>
      request(`/ventanillas/${id}/apoyos`, { method: 'POST', body: JSON.stringify(data) }),
    toggleApoyo: (id: number, aid: number, data: any) =>
      request(`/ventanillas/${id}/apoyos/${aid}`, { method: 'PATCH', body: JSON.stringify(data) }),
    solicitudes: (id: number, estado?: string) => {
      const qs = estado ? `?estado=${estado}` : '';
      return request(`/ventanillas/${id}/solicitudes${qs}`);
    },
    cambiarEstado: (id: number, sid: number, data: any) =>
      request(`/ventanillas/${id}/solicitudes/${sid}`, { method: 'PATCH', body: JSON.stringify(data) }),
  },
  oferta: {
    municipios: (params?: any) => {
      const qs = new URLSearchParams(params).toString();
      return request(`/oferta/municipios${qs ? '?' + qs : ''}`);
    },
    interesMunicipio: (municipio: string, data: { bodega_id: number; tipo_maiz?: string; precio_ofrecido?: number; estado?: string }) =>
      request(`/oferta/municipios/${encodeURIComponent(municipio)}/interes`, { method: 'POST', body: JSON.stringify(data) }),
    misIntereses: () => request('/oferta/mis-intereses'),
    quitarInteres: (id: number | string) => request(`/oferta/intereses/${id}`, { method: 'DELETE' }),
  },
  disponibilidad: {
    list: () => request('/productor/disponibilidad'),
    create: (data: any) => request('/productor/disponibilidad', { method: 'POST', body: JSON.stringify(data) }),
    cancel: (id: number) => request(`/productor/disponibilidad/${id}`, { method: 'DELETE' }),
  },
  precios: {
    dashboard: () => request('/precios/dashboard'),
  },
  filtrosGuardados: {
    list: () => request('/filtros-guardados'),
    create: (data: any) => request('/filtros-guardados', { method: 'POST', body: JSON.stringify(data) }),
    toggle: (id: number, activo: boolean) =>
      request(`/filtros-guardados/${id}`, { method: 'PATCH', body: JSON.stringify({ activo }) }),
    remove: (id: number) => request(`/filtros-guardados/${id}`, { method: 'DELETE' }),
  },
  propuestas: {
    mias: () => request('/propuestas/mias'),
    create: (data: any) => request('/propuestas', { method: 'POST', body: JSON.stringify(data) }),
    cancel: (id: number) => request(`/propuestas/${id}`, { method: 'DELETE' }),
    disponibles: (params?: { bodega_id?: number; tipo_maiz?: string; volumen_min?: number; radio_km?: number }) => {
      const clean: Record<string, string> = {};
      Object.entries(params || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') clean[k] = String(v); });
      const qs = new URLSearchParams(clean).toString();
      return request(`/propuestas/disponibles${qs ? '?' + qs : ''}`);
    },
    ofertas: (id: number | string) => request(`/propuestas/${id}/ofertas`),
    miOferta: (id: number | string) => request(`/propuestas/${id}/mi-oferta`),
    ofertar: (id: number | string, data: any) =>
      request(`/propuestas/${id}/ofertas`, { method: 'POST', body: JSON.stringify(data) }),
    retirarOferta: (id: number | string, ofertaId: number | string) =>
      request(`/propuestas/${id}/ofertas/${ofertaId}`, { method: 'DELETE' }),
    aceptar: (id: number | string, oferta_id: number) =>
      request(`/propuestas/${id}/aceptar`, { method: 'POST', body: JSON.stringify({ oferta_id }) }),
  },
  home: {
    stats: () => request('/home/stats'),
  },
  notificaciones: {
    mis: () => request('/alertas/notificaciones/mis'),
    leer: (id: number) => request(`/alertas/notificaciones/${id}/leer`, { method: 'PATCH' }),
    leerTodas: () => request('/alertas/notificaciones/leer-todas', { method: 'PATCH' }),
  },
  catalogos: {
    tipoMaiz: () => request('/bodegas/catalogos'),
    variedades: () => request('/infraestructura/catalogos'),
    variedadesCultivo: (tipoMaiz: string) => request(`/catalogos-productor?tipo_maiz=${encodeURIComponent(tipoMaiz)}`),
  },
  productor: {
    loginPin: (curp: string, pin: string) =>
      request('/productor/auth/login-pin', { method: 'POST', body: JSON.stringify({ curp, pin }) }),
    registroNuevo: (data: Record<string, unknown>) =>
      request('/productor/auth/registro-nuevo', { method: 'POST', body: JSON.stringify(data) }),
    dashboard: () => request('/productor/dashboard'),
    precios: () => request('/productor/precios'),
    actualizarUbicacion: (lat: number, lng: number) =>
      request('/productor/ubicacion', { method: 'PATCH', body: JSON.stringify({ lat, lng }) }),
    solicitarApoyo: (data: { infraestructura_id: number; tipo_apoyo: string; notas?: string }) =>
      request('/productor/solicitar-apoyo', { method: 'POST', body: JSON.stringify(data) }),
    misSolicitudes: () => request('/productor/mis-solicitudes'),
    perfil: () => request('/productor/perfil'),
    actualizarPerfil: (data: { telefono?: string; programas_beneficiario?: string[] }) =>
      request('/productor/perfil', { method: 'PATCH', body: JSON.stringify(data) }),
    obtenerEncuesta: () => request('/productor/encuesta-insumos'),
    guardarEncuesta: (data: Record<string, unknown>) =>
      request('/productor/encuesta-insumos', { method: 'PUT', body: JSON.stringify(data) }),
  },
  tecnico: {
    login: (email: string, password: string) =>
      request('/tecnico/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
    consultarCurp: (curp: string) =>
      request('/tecnico/consultar-curp', { method: 'POST', body: JSON.stringify({ curp }) }),
    registroAlterno: (data: Record<string, unknown>) =>
      request('/tecnico/registro-alterno', { method: 'POST', body: JSON.stringify(data) }),
    misRegistros: () => request('/tecnico/mis-registros'),
    productorUPs: (producerId: number | string) => request(`/tecnico/productor/${producerId}/ups`),
    agregarUP: (producerId: number | string, data: Record<string, unknown>) =>
      request(`/tecnico/productor/${producerId}/ups`, { method: 'POST', body: JSON.stringify(data) }),
    editarProductor: (producerId: number | string, data: Record<string, unknown>) =>
      request(`/tecnico/productor/${producerId}`, { method: 'PATCH', body: JSON.stringify(data) }),
    perfil: () => request('/tecnico/perfil'),
    actualizarPerfil: (data: { telefono?: string }) =>
      request('/tecnico/perfil', { method: 'PATCH', body: JSON.stringify(data) }),
    cambiarPassword: (password_actual: string, password_nueva: string) =>
      request('/tecnico/perfil/cambiar-password', { method: 'POST', body: JSON.stringify({ password_actual, password_nueva }) }),
    obtenerEncuesta: (producerId: number | string) => request(`/tecnico/productor/${producerId}/encuesta-insumos`),
    guardarEncuesta: (producerId: number | string, data: Record<string, unknown>) =>
      request(`/tecnico/productor/${producerId}/encuesta-insumos`, { method: 'POST', body: JSON.stringify(data) }),
  },
  ups: {
    crearCiclo: (upId: number | string, data: Record<string, unknown>) =>
      request(`/ups/${upId}/cycles`, { method: 'POST', body: JSON.stringify(data) }),
    listarCiclos: (upId: number | string) => request(`/ups/${upId}/cycles`),
  },
  cycles: {
    crearCultivo: (cycleId: number | string, data: Record<string, unknown>) =>
      request(`/cycles/${cycleId}/crops`, { method: 'POST', body: JSON.stringify(data) }),
    eliminarCiclo: (cycleId: number | string) =>
      request(`/cycles/${cycleId}`, { method: 'DELETE' }),
  },
  // Módulo de Frijol (técnicos ECA)
  frijol: {
    catalogos: () => request('/frijol/catalogos'),
    estados: () => request('/frijol/estados'),
    municipios: (stateId: string) => request(`/frijol/municipios?state_id=${encodeURIComponent(stateId)}`),
    municipiosDelPais: () => request('/frijol/municipios-del-pais'),
    localidades: (stateId: string) => request(`/frijol/localidades?state_id=${encodeURIComponent(stateId)}`),
    consultarCurp: (curp: string) => request('/frijol/consultar-curp', { method: 'POST', body: JSON.stringify({ curp }) }),
    registrar: (cuerpo: unknown, idempotencyKey: string, signal?: AbortSignal) =>
      request('/frijol/registros', { method: 'POST', body: JSON.stringify(cuerpo), headers: { 'Idempotency-Key': idempotencyKey }, signal }),
    misRegistros: (f?: { estatus?: string; verificacion?: string; q?: string }) => {
      const qs = new URLSearchParams(Object.entries(f || {}).filter(([, v]) => v) as [string, string][]).toString();
      return request(`/frijol/mis-registros${qs ? `?${qs}` : ''}`);
    },
    productor: (id: number | string) => request(`/frijol/productores/${id}`),
    corregirProductor: (id: number | string, data: unknown) => request(`/frijol/productores/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
    corregirCurp: (id: number | string, curp: string) => request(`/frijol/productores/${id}/curp`, { method: 'PATCH', body: JSON.stringify({ curp }) }),
    usarDatosOficiales: (id: number | string) => request(`/frijol/productores/${id}/usar-datos-oficiales`, { method: 'POST' }),
    corregirCultivo: (cycleCropId: number | string, cultivo: unknown) => request(`/frijol/cultivos/${cycleCropId}`, { method: 'PATCH', body: JSON.stringify({ cultivo }) }),
    completarUbicacionParcela: (upId: number | string, data: { poligono: [number, number][]; area_real_ha?: number | null; motivo_diferencia?: string | null }) =>
      request(`/frijol/parcelas/${upId}/ubicacion`, { method: 'PUT', body: JSON.stringify(data) }),
    acuse: async (cycleCropId: number | string): Promise<Blob> => {
      const res = await apiFetch(`/frijol/registros/${cycleCropId}/acuse`);
      if (!res.ok) throw new Error('No se pudo descargar el acuse');
      return res.blob();
    },
    // Mapas sin conexión (Etapa 1). Respuestas crudas: el cliente verifica huellas sobre los bytes recibidos.
    mapas: {
      manifiesto: (signal?: AbortSignal) => request<Manifiesto>('/frijol/mapas/manifiesto', { signal }),
      indice: (paqueteId: string, signal?: AbortSignal) => apiFetch(`/frijol/mapas/paquetes/${encodeURIComponent(paqueteId)}/indice`, { signal }),
      datos: (paqueteId: string, desde: number, hasta: number, signal?: AbortSignal) =>
        apiFetch(`/frijol/mapas/paquetes/${encodeURIComponent(paqueteId)}/datos`, { headers: { Range: `bytes=${desde}-${hasta}` }, signal }),
      limites: (estadoId: string, signal?: AbortSignal) => apiFetch(`/frijol/mapas/limites/${encodeURIComponent(estadoId)}`, { signal }),
    },
  },
  // T10 · Solicitudes de cambio de datos personales (técnicos de maíz y frijol)
  solicitudes: {
    resumen: () => request('/solicitudes-cambio/resumen'),
    porResolver: () => request('/solicitudes-cambio/por-resolver'),
    mias: (programa?: string) => request(`/solicitudes-cambio/mias${programa ? `?programa=${programa}` : ''}`),
    marcarVistas: () => request('/solicitudes-cambio/marcar-vistas', { method: 'POST', body: '{}' }),
    campos: (producerId: number | string, programa: string) => request(`/solicitudes-cambio/campos/${producerId}?programa=${programa}`),
    crear: (data: { producer_id: number; programa: string; campo: string; valor_nuevo: string; motivo: string }) =>
      request('/solicitudes-cambio', { method: 'POST', body: JSON.stringify(data) }),
    aprobar: (id: number, confirmar = false) => request(`/solicitudes-cambio/${id}/aprobar`, { method: 'POST', body: JSON.stringify({ confirmar }) }),
    rechazar: (id: number, motivo: string) => request(`/solicitudes-cambio/${id}/rechazar`, { method: 'POST', body: JSON.stringify({ motivo }) }),
    cancelar: (id: number) => request(`/solicitudes-cambio/${id}/cancelar`, { method: 'POST', body: '{}' }),
  },
  admin: {
    solicitudes: {
      lista: (f: Record<string, string | number | undefined> = {}) => {
        const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v !== undefined && v !== '') as [string, string][]).toString();
        return request(`/admin/solicitudes-cambio${qs ? `?${qs}` : ''}`);
      },
      tecnicos: () => request('/admin/solicitudes-cambio/tecnicos'),
      detalle: (id: number) => request(`/admin/solicitudes-cambio/${id}`),
      aprobar: (id: number, confirmar = false) => request(`/admin/solicitudes-cambio/${id}/aprobar`, { method: 'POST', body: JSON.stringify({ confirmar }) }),
      rechazar: (id: number, motivo: string) => request(`/admin/solicitudes-cambio/${id}/rechazar`, { method: 'POST', body: JSON.stringify({ motivo }) }),
    },
    frijol: {
      resumen: (f: Record<string, string | undefined> = {}) => {
        const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]).toString();
        return request(`/admin/frijol/resumen${qs ? `?${qs}` : ''}`);
      },
      filtros: (estado?: string) => request(`/admin/frijol/filtros${estado ? `?estado=${encodeURIComponent(estado)}` : ''}`),
      registros: (f: Record<string, string | number | undefined>) => {
        const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v !== undefined && v !== '') as [string, string][]).toString();
        return request(`/admin/frijol/registros${qs ? `?${qs}` : ''}`);
      },
      mapa: (f: Record<string, string | undefined>) => {
        const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]).toString();
        return request(`/admin/frijol/mapa${qs ? `?${qs}` : ''}`);
      },
      productor: (id: number | string) => request(`/admin/frijol/productores/${id}`),
      exportar: async (f: Record<string, string | undefined>): Promise<Blob> => {
        const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]).toString();
        const res = await apiFetch(`/admin/frijol/exportar${qs ? `?${qs}` : ''}`);
        if (!res.ok) throw new Error(res.status === 403 ? 'No tienes permiso para exportar' : 'No se pudo generar el Excel');
        return res.blob();
      },
    },
    tecnicos: {
      listar: (filtros?: string | { q?: string; programa?: string; tipo_tecnico?: string; state_id?: string }) => {
        const f = typeof filtros === 'string' ? { q: filtros } : (filtros || {});
        const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]).toString();
        return request(`/admin/tecnicos${qs ? `?${qs}` : ''}`);
      },
      catalogos: () => request('/admin/tecnicos/catalogos'),
      municipios: (stateId: string) => request(`/admin/tecnicos/municipios?state_id=${encodeURIComponent(stateId)}`),
      crear: (data: Record<string, unknown>) =>
        request('/admin/tecnicos', { method: 'POST', body: JSON.stringify(data) }),
      detalle: (id: number | string) => request(`/admin/tecnicos/${id}`),
      editar: (id: number | string, data: Record<string, unknown>) =>
        request(`/admin/tecnicos/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
      resetPassword: (id: number | string) =>
        request(`/admin/tecnicos/${id}/reset-password`, { method: 'POST' }),
      eliminar: (id: number | string) =>
        request(`/admin/tecnicos/${id}`, { method: 'DELETE' }),
    },
  },
};

import { useEffect, useRef, useState } from 'react';
import { PageHeaderTecnico } from '../../../components/LayoutTecnico';
import { useAuthStore } from '../../../store/auth';
import { useConexion } from '../useConexion';
import { descartarPendiente, eliminarMapasSinAcceso, eliminarPaqueteLocal, guardarAccesos, resumirMapasDispositivo } from './almacenMapas';
import type { ResumenMapasDispositivo } from './almacenMapas';
import { leerManifiestoLocal } from './accesosMapas';
import { avisarCambioMapas, identidadActual } from './contextoMapas';
import { recuperarDescargasInterrumpidas } from './descargaMapas';
import { consultarDescarga, descargarMapa } from './descargaMapasApi';
import { esErrorDeCuota, fmtBytes } from './espacioMapas';
import { useConciliacionMapas } from './useConciliacionMapas';
import { cartografiaAntigua, hayActualizacion, verificarMapa } from './versionesMapas';
import type { AccesoLocal, Manifiesto, MunicipioManifiesto, PaqueteLocal, PaqueteManifiesto } from './tipos';

interface Seleccion {
  municipio: MunicipioManifiesto;
  paquete: PaqueteManifiesto;
  plan: Awaited<ReturnType<typeof consultarDescarga>>;
}

const boton = 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50';
const sinMapas: ResumenMapasDispositivo = { propios: [], compartidos: {}, bytesOtros: 0, bytesSinAcceso: 0, cantidadSinAcceso: 0 };

function mensaje(error: unknown): string {
  if (esErrorDeCuota(error)) return 'El dispositivo agotó el espacio. Libera espacio y reanuda la descarga.';
  return error instanceof Error ? error.message : 'No se pudo completar la operación.';
}

export default function MapasSinConexionPage() {
  const usuario = useAuthStore(s => s.user?.userId);
  return <MapasUsuario key={usuario} usuario={usuario} />;
}

function MapasUsuario({ usuario }: { usuario: number | undefined }) {
  const enLinea = useConexion();
  const conciliacion = useConciliacionMapas(usuario, enLinea);
  const revision = conciliacion?.revision;
  const [copia, setCopia] = useState<Manifiesto | null>(null);
  const manifiesto = revision ? revision.manifiesto : copia;
  const [dispositivo, setDispositivo] = useState(sinMapas);
  const locales = dispositivo.propios;
  const remotoPorId = new Map(manifiesto?.municipios.flatMap(municipio =>
    municipio.paquetes.map(paquete => [paquete.id, { municipio, paquete }] as const)));
  const [vista, setVista] = useState<Seleccion | null>(null);
  const localVista = locales.find(p => p.id === vista?.paquete.id);
  const [mensajePagina, setMensajePagina] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const autorizacionActual = !!revision?.manifiesto;
  const [avance, setAvance] = useState('');
  const operacion = useRef<AbortController | null>(null);

  useEffect(() => {
    const id = identidadActual()?.userId;
    if (id === undefined) return;
    const control = new AbortController();
    async function cargar(id: number) {
      await recuperarDescargasInterrumpidas();
      const [guardado, mapas] = await Promise.all([leerManifiestoLocal(id), resumirMapasDispositivo(id)]);
      let cambios = false;
      for (const p of mapas.propios) {
        control.signal.throwIfAborted();
        const resultado = await verificarMapa(p, false, control.signal);
        cambios ||= resultado.cambiado;
      }
      if (cambios) avisarCambioMapas();
      const resumen = cambios ? await resumirMapasDispositivo(id) : mapas;
      if (control.signal.aborted) return;
      setDispositivo(resumen);
      setCopia(guardado);
    }
    void cargar(id).catch(error => {
      if (!control.signal.aborted) setMensajePagina(`No se pudo cargar Mis zonas. ${mensaje(error)}`);
    });
    return () => control.abort();
  }, [usuario, enLinea, revision]);

  useEffect(() => () => operacion.current?.abort(), []);

  async function ejecutar(accion: (signal: AbortSignal, id: number) => Promise<void>) {
    const id = identidadActual()?.userId;
    if (id === undefined || operacion.current) return;
    const control = new AbortController();
    operacion.current = control;
    setOcupado(true);
    setMensajePagina('');
    try { await accion(control.signal, id); }
    catch (error) { setMensajePagina(control.signal.aborted ? 'Operación cancelada.' : mensaje(error)); }
    finally {
      operacion.current = null;
      setOcupado(false);
      setAvance('');
    }
  }

  function revisar(municipio: MunicipioManifiesto, paquete: PaqueteManifiesto) {
    if (!manifiesto || !enLinea || !autorizacionActual) return;
    const { configuracion } = manifiesto;
    void ejecutar(async signal => {
      setVista(null);
      const plan = await consultarDescarga(paquete, configuracion, signal);
      signal.throwIfAborted();
      setVista({ municipio, paquete, plan });
    });
  }

  function descargar() {
    if (!vista || !manifiesto || !enLinea || !autorizacionActual || !vista.plan.limites.cabe) return;
    const { municipio, paquete } = vista;
    if (!manifiesto.municipios.some(m => m.paquetes.some(p => p.id === paquete.id && p.indice_sha256 === paquete.indice_sha256))) return;
    const { configuracion } = manifiesto;
    void ejecutar(async (signal, id) => {
      try {
        await descargarMapa(paquete, municipio, configuracion, {
          signal,
          progreso: (guardados, total) => setAvance(`${fmtBytes(guardados)} de ${fmtBytes(total)} guardados`),
          pausa: pausada => { if (pausada) setAvance('Descarga pausada. Esperando conexión.'); },
        });
      } catch (error) {
        if (identidadActual()?.userId === id) setDispositivo(await resumirMapasDispositivo(id));
        throw error;
      }
      signal.throwIfAborted();
      if (identidadActual()?.userId !== id) return;
      await guardarAccesos([{ usuario: id, paquete: paquete.id, estado: 'vigente', verificado_en: new Date().toISOString() }]);
      avisarCambioMapas();
      setDispositivo(await resumirMapasDispositivo(id));
      setVista(null);
      setMensajePagina('Mapa disponible sin conexión.');
    });
  }

  function eliminar(mapas: PaqueteLocal[]) {
    if (!window.confirm(mapas.length === 1 ? '¿Eliminar este mapa?' : '¿Eliminar todos tus mapas?')) return;
    void ejecutar(async (signal, id) => {
      const compartidos: AccesoLocal[] = [];
      for (const mapa of mapas) {
        signal.throwIfAborted();
        try { await eliminarPaqueteLocal(mapa.id, id); }
        catch (error) {
          if (!(error instanceof Error) || error.message !== 'COMPARTIDO') throw error;
          compartidos.push({ usuario: id, paquete: mapa.id, estado: 'quitado' as const, verificado_en: new Date().toISOString() });
        }
      }
      signal.throwIfAborted();
      await guardarAccesos(compartidos);
      avisarCambioMapas();
      const resumen = await resumirMapasDispositivo(id);
      setDispositivo(resumen);
      setMensajePagina(compartidos.length
        ? `Los mapas compartidos se quitaron de tu cuenta y siguen disponibles para quienes los usan. Mapas de otros usuarios: ${fmtBytes(resumen.bytesOtros)}.`
        : 'Mapas eliminados.');
    });
  }

  function limpiarSinAcceso() {
    if (!window.confirm('¿Eliminar los mapas que ningún técnico tiene autorizados en este dispositivo?')) return;
    void ejecutar(async (signal, id) => {
      const total = await eliminarMapasSinAcceso(signal);
      avisarCambioMapas();
      setDispositivo(await resumirMapasDispositivo(id));
      setMensajePagina(total === 1 ? 'Se eliminó un mapa sin acceso.' : `Se eliminaron ${total} mapas sin acceso.`);
    });
  }

  function verificarTodos() {
    void ejecutar(async (signal, id) => {
      let faltantes = 0, danados = 0, cambios = false;
      setVista(null);
      for (const mapa of locales) {
        const resultado = await verificarMapa(mapa, true, signal);
        if (resultado.estado === 'faltante') faltantes++;
        if (resultado.estado === 'danado') danados++;
        cambios ||= resultado.cambiado;
      }
      if (cambios) avisarCambioMapas();
      setDispositivo(await resumirMapasDispositivo(id));
      setMensajePagina(faltantes || danados
        ? `Verificación terminada. Mapas con bloques faltantes: ${faltantes}. Mapas dañados: ${danados}.`
        : 'Los mapas guardados pasaron la verificación.');
    });
  }

  function descartarActualizacion(p: PaqueteLocal) {
    if (!window.confirm('¿Descartar la actualización pendiente? El mapa activo seguirá disponible.')) return;
    void ejecutar(async (signal, id) => {
      signal.throwIfAborted();
      await descartarPendiente(p.id);
      avisarCambioMapas();
      setVista(null);
      setDispositivo(await resumirMapasDispositivo(id));
      setMensajePagina('Actualización descartada. Se conservó la versión activa.');
    });
  }

  return (
    <div>
      <PageHeaderTecnico title="Mapas sin conexión" back="/frijol/tecnico/perfil" />
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-5 text-slate-900">
      {mensajePagina && <p role="status">{mensajePagina}</p>}
      {conciliacion?.error && <p role="status">No se pudo actualizar Mis zonas. {conciliacion.error}</p>}
      {!!revision?.revocados && <p role="status">{revision.revocados === 1 ? '1 mapa dejó de estar asignado a ti.' : `${revision.revocados} mapas dejaron de estar asignados a ti.`}</p>}
      {revision?.manifiesto === null && <p>Tu cuenta ya no tiene acceso a los mapas de Frijol.</p>}
      <section aria-labelledby="mis-zonas" className="space-y-3">
        <h2 id="mis-zonas" className="text-lg font-semibold">Mis zonas</h2>
        {!manifiesto && !enLinea && <p>Sin conexión y sin una copia guardada de tus zonas.</p>}
        {!enLinea && manifiesto && <p>Conéctate para revisar o descargar un mapa.</p>}
        {manifiesto?.municipios.length === 0 && <p>No tienes municipios asignados.</p>}
        {manifiesto?.municipios.map(m => (
          <div key={m.municipio_id} className="rounded-lg border border-slate-200 p-3">
            <p className="font-medium">{m.municipio}, {m.estado}</p>
            {m.paquetes.length === 0 && <p>Sin paquete disponible.</p>}
            {m.paquetes.map(p => (
              <button className={boton} key={p.id} type="button" disabled={ocupado || !enLinea || !autorizacionActual}
                onClick={() => revisar(m, p)}>Revisar mapa · {fmtBytes(p.bytes)}</button>
            ))}
          </div>
        ))}
      </section>
      {vista && <section aria-labelledby="revision" className="space-y-3 rounded-lg border border-slate-200 p-3">
        <h2 id="revision" className="font-semibold">{vista.municipio.municipio}</h2>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <dt>A transferir</dt><dd>{fmtBytes(vista.plan.espacio.transferir)}</dd>
          <dt>Ya en el dispositivo</dt><dd>{fmtBytes(vista.plan.espacio.presentes)}</dd>
          <dt>Espacio adicional estimado</dt><dd>{fmtBytes(vista.plan.espacio.adicional)}</dd>
          <dt>Tamaño total</dt><dd>{fmtBytes(vista.plan.espacio.total)}</dd>
          {localVista && hayActualizacion(localVista, vista.paquete) && <>
            <dt>Pico estimado de mapas al actualizar</dt><dd>{fmtBytes(vista.plan.picoMapas)}</dd>
          </>}
          <dt>Disponible para mapas</dt><dd>{vista.plan.limites.disponibleReserva === null ? 'No se pudo estimar' : fmtBytes(vista.plan.limites.disponibleReserva)}</dd>
        </dl>
        <p className="text-sm">Si usas datos móviles, la descarga consume parte de tu plan.</p>
        {vista.plan.limites.motivos.map(m => <p key={m} className="text-sm text-red-700">{m}</p>)}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={boton} disabled={ocupado || !enLinea || !autorizacionActual || !vista.plan.limites.cabe}
            onClick={descargar}>{localVista?.pendiente ? 'Reanudar' : localVista && hayActualizacion(localVista, vista.paquete)
              ? 'Actualizar' : localVista?.activo && localVista.activo.estado !== 'completo' ? 'Reparar'
                : !localVista && vista.plan.espacio.presentes > 0 && vista.plan.espacio.transferir > 0 ? 'Reanudar' : 'Descargar'}</button>
          {ocupado && <button type="button" className={boton} onClick={() => operacion.current?.abort()}>Cancelar</button>}
        </div>
        {avance && <p role="status">{avance}</p>}
      </section>}
      <section aria-labelledby="mis-mapas" className="space-y-3">
        <h2 id="mis-mapas" className="text-lg font-semibold">Mis mapas</h2>
        {locales.length === 0 && <p>Tus mapas descargados aparecerán aquí.</p>}
        {locales.map(p => {
          const remoto = remotoPorId.get(p.id);
          const actualizable = hayActualizacion(p, remoto?.paquete);
          const conProblemas = !!p.activo && p.activo.estado !== 'completo';
          return <div key={p.id} className="rounded-lg border border-slate-200 p-3">
          <p className="font-medium">{p.municipio}, {p.estado}</p>
          {p.activo && <p className="text-sm">{fmtBytes(p.activo.bytes)} · Cartografía {p.activo.fecha_cartografia}</p>}
          {p.activo && cartografiaAntigua(p.activo.fecha_cartografia, manifiesto?.configuracion.aviso_referencia_meses ?? 24) &&
            <p className="text-sm text-amber-800">La cartografía de este mapa puede estar desactualizada.</p>}
          {actualizable && <p className="text-sm font-medium">Actualización disponible</p>}
          {conProblemas && <p className="text-sm text-amber-800">
            {p.activo?.estado === 'danado' ? 'Mapa dañado. Puedes repararlo con conexión.' : 'Faltan bloques del mapa. Puedes repararlo con conexión.'}
          </p>}
          {remoto && (actualizable || conProblemas) && <button type="button" className={boton}
            disabled={ocupado || !enLinea || !autorizacionActual}
            onClick={() => revisar(remoto.municipio, remoto.paquete)}>{actualizable ? 'Revisar actualización' : 'Revisar reparación'}</button>}
          {p.activo && p.pendiente && p.pendiente.sha !== p.activo.sha && <button type="button" className={boton} disabled={ocupado || p.pendiente.estado === 'descargando'}
            onClick={() => descartarActualizacion(p)}>Descartar actualización</button>}
          {Object.hasOwn(dispositivo.compartidos, p.id) && <p className="text-sm">
            Compartido con otro usuario ({fmtBytes(dispositivo.compartidos[p.id])}). Se libera cuando nadie más lo use.
          </p>}
          <button type="button" className={boton} disabled={ocupado} onClick={() => eliminar([p])}>Eliminar</button>
          <button type="button" className={boton} disabled={ocupado} onClick={() => {
            if (!window.confirm('¿Quitar este mapa de tu cuenta?')) return;
            void ejecutar(async (_signal, id) => {
              await guardarAccesos([{ usuario: id, paquete: p.id, estado: 'quitado', verificado_en: new Date().toISOString() }]);
              avisarCambioMapas();
              setDispositivo(await resumirMapasDispositivo(id));
            });
          }}>Quitar de mi cuenta</button>
        </div>;
        })}
        {locales.length > 0 && <div className="flex flex-wrap gap-2">
          <button type="button" className={boton} disabled={ocupado} onClick={verificarTodos}>Verificar mapas</button>
          <button type="button" className={boton} disabled={ocupado} onClick={() => eliminar(locales)}>Eliminar todos</button>
        </div>}
        {dispositivo.bytesOtros > 0 && <p>Mapas de otros usuarios: {fmtBytes(dispositivo.bytesOtros)}</p>}
        {dispositivo.cantidadSinAcceso > 0 && <div className="space-y-2">
          <p>Sin acceso: {fmtBytes(dispositivo.bytesSinAcceso)} que se pueden liberar.</p>
          <button type="button" className={boton} disabled={ocupado} onClick={limpiarSinAcceso}>Eliminar mapas sin acceso</button>
        </div>}
      </section>
      </div>
    </div>
  );
}

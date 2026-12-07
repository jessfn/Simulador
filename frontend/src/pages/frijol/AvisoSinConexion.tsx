import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, CloudDownload, Loader2, MapPin, WifiOff } from 'lucide-react';
import { leerEstadoPrecarga, precargarSinConexion, type EstadoPrecarga } from './precargaSinConexion';
import { leerManifiestoLocal, type RevisionMapas } from './mapas/accesosMapas';
import { bloquesPresentes } from './mapas/almacenMapas';
import { identidadActual, obtenerCapacidad, suscribirCambiosMapas } from './mapas/contextoMapas';

const fechaCorta = (iso: string) => new Date(iso).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Tarjeta del tablero: descarga con señal lo necesario para capturar en campo y dice si el teléfono ya está listo. */
export default function AvisoSinConexion({ enLinea, usuario, revisionMapas }: {
  enLinea: boolean;
  usuario: number | undefined;
  revisionMapas: RevisionMapas | undefined;
}) {
  const [estado, setEstado] = useState<EstadoPrecarga | null>(null);
  const [descargando, setDescargando] = useState(false);
  const [mapas, setMapas] = useState<{ usuario: number; aviso: string | null } | null>(null);

  async function descargar(forzar: boolean) {
    setDescargando(true);
    try { setEstado(await precargarSinConexion(forzar)); } finally { setDescargando(false); }
  }

  useEffect(() => {
    let vivo = true;
    void leerEstadoPrecarga().then(guardado => { if (vivo) setEstado(guardado); });
    // Al abrir el tablero y cada vez que vuelve la señal
    if (enLinea) {
      void precargarSinConexion(false).then(nuevo => { if (vivo) setEstado(nuevo); });
    }
    return () => { vivo = false; };
  }, [enLinea]);

  useEffect(() => {
    if (usuario === undefined) return;
    let vigente = true;
    let lectura = 0;
    function revisar() {
      const turno = ++lectura;
      if (usuario === undefined || identidadActual()?.userId !== usuario) return;
      const id = usuario;
      async function comprobar() {
        const [capacidad, manifiesto] = await Promise.all([
          obtenerCapacidad(),
          revisionMapas ? revisionMapas.manifiesto : leerManifiestoLocal(id),
        ]);
        const completos = capacidad?.paquetes.filter(p => p.paquete.activo?.estado === 'completo' && p.celdas.size > 0) ?? [];
        const presentes = await bloquesPresentes([...new Set(completos.flatMap(p => [...p.celdas.values()]))]);
        const municipiosListos = new Set(completos
          .filter(p => [...p.celdas.values()].every(k => presentes.has(k)))
          .map(p => p.paquete.municipio_id));
        if (!manifiesto) return municipiosListos.size ? 'Conéctate para confirmar la cobertura de tus mapas.' : 'Faltan mapas sin conexión.';
        if (!manifiesto.municipios.length) return 'No tienes municipios asignados para descargar mapas.';
        const pendientes = manifiesto.municipios.filter(m => !municipiosListos.has(m.municipio_id));
        if (!pendientes.length) return null;
        if (pendientes.every(m => !m.paquetes.length)) return 'Hay municipios asignados sin paquete de mapas disponible.';
        return `Faltan mapas sin conexión en ${pendientes.length} municipio${pendientes.length === 1 ? '' : 's'} de tu zona.`;
      }
      function publicar(aviso: string | null) {
        if (vigente && turno === lectura && identidadActual()?.userId === id) setMapas({ usuario: id, aviso });
      }
      void comprobar().then(publicar, () => publicar('No se pudo comprobar si tus mapas están listos.'));
    }
    const cancelar = suscribirCambiosMapas(revisar);
    revisar();
    return () => { vigente = false; cancelar(); };
  }, [usuario, enLinea, revisionMapas]);

  const faltan = estado?.estadosPendientes.length ?? 0;
  const avisoMapas = mapas && mapas.usuario === usuario ? mapas.aviso : 'Comprobando mapas sin conexión…';
  const color = descargando
    ? 'bg-white border-slate-200 text-slate-700'
    : !estado || faltan || avisoMapas
      ? 'bg-amber-50 border-amber-200 text-amber-900'
      : 'bg-[#eef8f2] border-emerald-200 text-[#0f3f26]';
  const accion = 'inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3 text-[13px] font-bold text-[#1A5C38] hover:bg-white/60';

  return (
    <div className={`rounded-2xl border px-4 py-3 text-[14px] ${color}`}>
      <div className="flex items-start gap-2.5" role="status">
        {descargando ? (
          <>
            <Loader2 size={18} className="mt-0.5 shrink-0 animate-spin text-[#1A5C38]" />
            <span>Descargando catálogos para trabajar sin señal…</span>
          </>
        ) : !estado ? (
          <>
            <WifiOff size={18} className="mt-0.5 shrink-0" />
            <span>{enLinea ? 'Preparando el teléfono para trabajar sin señal…' : 'Conéctate a internet una vez para descargar los catálogos antes de ir a campo.'}</span>
          </>
        ) : (
          <>
            {faltan || avisoMapas ? <CloudDownload size={18} className="mt-0.5 shrink-0" /> : <CheckCircle2 size={18} className="mt-0.5 shrink-0" />}
            <span>
              <span className="block font-bold">{faltan ? `Faltan las localidades de ${faltan} estado${faltan === 1 ? '' : 's'} de tu zona` : avisoMapas ?? 'Listo para trabajar sin señal'}</span>
              {faltan > 0 && avisoMapas && <span className="block">{avisoMapas}</span>}
              <span className="block text-[13px] opacity-80">Actualizado {fechaCorta(estado.actualizado)}{faltan ? ' · se descargan cuando haya señal' : ''}</span>
            </span>
          </>
        )}
      </div>
      <div className="mt-1 flex flex-wrap gap-x-2">
        <Link to="/frijol/tecnico/mapas" className={accion}>
          <MapPin size={16} aria-hidden="true" />
          Mapas sin conexión
        </Link>
        {enLinea && estado && !descargando && (
          <button type="button" onClick={() => void descargar(true)} className={accion}>
            Actualizar
          </button>
        )}
      </div>
    </div>
  );
}

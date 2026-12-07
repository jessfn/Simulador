import { api } from '../../../services/api';
import { guardarCapa, leerCapa } from './almacenMapas';
import { registrarDescarga } from './contextoMapas';
import { descargarPaquete, prepararDescarga } from './descargaMapas';
import type { ConfiguracionMapas, MunicipioManifiesto, PaqueteManifiesto } from './tipos';

const transporte = api.frijol.mapas;

export async function guardarLimitesParaMapa(estado: string, signal?: AbortSignal): Promise<void> {
  if (await leerCapa(estado)) return;
  const respuesta = await transporte.limites(estado, signal);
  if (!respuesta.ok) throw new Error(`No se pudieron descargar los límites (HTTP ${respuesta.status}).`);
  const bytes = await respuesta.arrayBuffer();
  const geojson = JSON.parse(new TextDecoder().decode(bytes)) as GeoJSON.FeatureCollection;
  if (geojson?.type !== 'FeatureCollection' || !Array.isArray(geojson.features)) throw new Error('Límites municipales inválidos.');
  signal?.throwIfAborted();
  await guardarCapa({ estado_id: estado, geojson, bytes: bytes.byteLength, guardado_en: new Date().toISOString() });
}

export function consultarDescarga(paquete: PaqueteManifiesto, configuracion: ConfiguracionMapas, signal?: AbortSignal) {
  return prepararDescarga(transporte, paquete, configuracion, signal);
}

/** Mientras la pantalla siga abierta, una pérdida de red pausa el rango actual y permite reanudar al reconectar. */
export async function descargarMapa(
  paquete: PaqueteManifiesto, municipio: MunicipioManifiesto, configuracion: ConfiguracionMapas,
  { signal, progreso, pausa }: {
    signal: AbortSignal;
    progreso?: (guardados: number, total: number) => void;
    pausa?: (sinConexion: boolean) => void;
  },
): Promise<void> {
  const sesion = new AbortController();
  const quitarRegistro = registrarDescarga(sesion);
  const cancelar = AbortSignal.any([signal, sesion.signal]);
  let enLinea = navigator.onLine;
  let intento: AbortController | undefined;
  let despertar: (() => void) | undefined;
  const baja = () => { enLinea = false; intento?.abort(); };
  const alta = () => { enLinea = true; despertar?.(); };
  const alCancelar = () => despertar?.();
  window.addEventListener('offline', baja);
  window.addEventListener('online', alta);
  cancelar.addEventListener('abort', alCancelar);
  try {
    for (;;) {
      cancelar.throwIfAborted();
      if (!enLinea) {
        pausa?.(true);
        while (!enLinea && !cancelar.aborted) await new Promise<void>(resolve => { despertar = resolve; });
        despertar = undefined;
        cancelar.throwIfAborted();
        pausa?.(false);
      }
      intento = new AbortController();
      try {
        const abortar = AbortSignal.any([cancelar, intento.signal]);
        await descargarPaquete(transporte, paquete, municipio, configuracion, {
          signal: abortar, progreso,
        });
        await guardarLimitesParaMapa(paquete.estado_id, abortar);
        return;
      } catch (error) {
        if (cancelar.aborted || !intento.signal.aborted) throw error;
      } finally {
        intento = undefined;
      }
    }
  } finally {
    quitarRegistro();
    window.removeEventListener('offline', baja);
    window.removeEventListener('online', alta);
    cancelar.removeEventListener('abort', alCancelar);
  }
}

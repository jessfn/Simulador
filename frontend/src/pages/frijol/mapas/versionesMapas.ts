import { bloquesPresentes, claveBloque, guardarEstadoActivo, leerBloqueCrudo, leerIndice } from './almacenMapas';
import { sha256 } from './formatoBloque';
import type { EstadoActivo, PaqueteLocal, PaqueteManifiesto } from './tipos';

export function hayActualizacion(local: PaqueteLocal, remoto?: PaqueteManifiesto): boolean {
  return !!local.activo && remoto?.id === local.id && remoto.indice_sha256 !== local.activo.sha;
}

export function cartografiaAntigua(fecha: string, meses: number, ahora = new Date()): boolean {
  const coincidencia = /^(\d{4})-(0[1-9]|1[0-2])(?:-|$)/.exec(fecha);
  if (!coincidencia) return false;
  const mesCartografia = Number(coincidencia[1]) * 12 + Number(coincidencia[2]) - 1;
  return ahora.getFullYear() * 12 + ahora.getMonth() - mesCartografia >= meses;
}

/** En la revisión rápida solo se comprueban claves, sin cargar los bytes. */
export async function verificarMapa(paquete: PaqueteLocal, completa: boolean, signal?: AbortSignal) {
  const activo = paquete.activo;
  if (!activo) return { estado: null, cambiado: false };
  const indice = await leerIndice(paquete.id, activo.sha);
  let estado: EstadoActivo = 'completo';
  if (!indice) estado = 'faltante';
  else if (!Array.isArray(indice.bloques) || indice.bloques.length !== activo.bloques ||
      indice.bloques.some(b => !b || typeof b.i !== 'string' || typeof b.h !== 'string')) estado = 'danado';
  else {
    const claves = indice.bloques.map(b => claveBloque(b.i, b.h));
    const presentes = await bloquesPresentes(claves);
    if (presentes.size !== claves.length) estado = 'faltante';
    if (completa) {
      for (const [i, clave] of claves.entries()) {
        signal?.throwIfAborted();
        const bloque = await leerBloqueCrudo(clave);
        if (!bloque) { estado = 'faltante'; continue; }
        if (await sha256(new Uint8Array(bloque.datos)) !== indice.bloques[i].h) {
          estado = 'danado';
          break;
        }
      }
    }
  }
  // Una búsqueda de claves no prueba que los bytes de un mapa dañado estén sanos.
  if (!completa && activo.estado === 'danado') estado = 'danado';
  const cambiado = await guardarEstadoActivo(paquete, estado, signal);
  return { estado, cambiado };
}

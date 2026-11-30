import { PoolClient } from 'pg';
import { CampoPersonal, CAMPOS_PERSONALES, ErrorEdicion, escribirCampo, registrarCambioSinGastar } from './edicionUnica';
import { consultarIdentidadFrijol } from './frijolIdentidad';
import { PROGRAMA_FRIJOL } from '../utils/programas';

// Registros de frijol que la reverificación marcó para corrección porque los datos capturados no coinciden con RENAPO o el padrón SADER
// (identidad "verificada" + registro "requiere_correccion"). Aquí se dice qué difiere y se da la salida: usar los datos oficiales
// o corregirlos hasta que coincidan; en ambos casos el registro vuelve a "enviado".

interface Db { query: PoolClient['query'] }

const CAMPOS_IDENTIDAD: CampoPersonal[] = ['nombres', 'apellido_paterno', 'apellido_materno', 'sexo', 'fecha_nacimiento'];
const PREFIJO_DIFERENCIA = 'discrepancia_renapo_';

export interface DiferenciaIdentidad { campo: CampoPersonal; etiqueta: string; capturado: string | null; oficial: string }

// Misma comparación que la reverificación: sin acentos, en mayúsculas y sin espacios en los extremos
const comparable = (valor: unknown) => String(valor ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();

async function leerIdentidadActual(db: Db, productorId: number, bloquear = false): Promise<Record<string, string | null>> {
  const resultado = await db.query(
    `SELECT nombres AS nombres, apellido_paterno AS apellido_paterno, apellido_materno AS apellido_materno, sexo AS sexo,
            to_char(fecha_nacimiento, 'YYYY-MM-DD') AS fecha_nacimiento
       FROM productor WHERE productor_id = $1 ${bloquear ? 'FOR UPDATE' : ''}`, [productorId]);
  return resultado.rows[0] ?? {};
}

async function estaMarcadoPorDiferencias(db: Db, productorId: number): Promise<boolean> {
  const resultado = await db.query(
    `SELECT 1 FROM productor_programa
      WHERE productor_id = $1 AND programa = $2 AND verificacion_identidad = 'verificada' AND estatus_registro = 'requiere_correccion'`,
    [productorId, PROGRAMA_FRIJOL]);
  return resultado.rows.length > 0;
}

/** Diferencias que siguen vigentes: la última anotada por la reverificación en cada campo, si el dato actual aún no coincide. */
export async function diferenciasVigentes(db: Db, productorId: number): Promise<DiferenciaIdentidad[]> {
  const anotadas = await db.query(
    `SELECT DISTINCT ON (campo) substring(campo FROM ${PREFIJO_DIFERENCIA.length + 1}) AS campo_identidad, valor_nuevo AS valor_oficial
       FROM productor_cambios
      WHERE productor_id = $1 AND campo LIKE '${PREFIJO_DIFERENCIA}%'
      ORDER BY campo, id DESC`, [productorId]);
  const actual = await leerIdentidadActual(db, productorId);
  const diferencias: DiferenciaIdentidad[] = [];
  for (const anotada of anotadas.rows as Array<{ campo_identidad: string; valor_oficial: string }>) {
    const campo = anotada.campo_identidad as CampoPersonal;
    if (!CAMPOS_IDENTIDAD.includes(campo)) continue;
    if (comparable(actual[campo]) === comparable(anotada.valor_oficial)) continue;
    diferencias.push({ campo, etiqueta: CAMPOS_PERSONALES[campo].etiqueta, capturado: actual[campo] ?? null, oficial: anotada.valor_oficial });
  }
  return diferencias;
}

/** Si el registro estaba marcado por diferencias y ya no queda ninguna, vuelve a "enviado". Va dentro de la transacción de quien corrige. */
export async function liberarSiYaCoincide(client: Db, productorId: number): Promise<boolean> {
  if (!(await estaMarcadoPorDiferencias(client, productorId))) return false;
  if ((await diferenciasVigentes(client, productorId)).length > 0) return false;
  await client.query(
    `UPDATE productor_programa SET estatus_registro = 'enviado', actualizado_en = NOW()
      WHERE productor_id = $1 AND programa = $2 AND estatus_registro = 'requiere_correccion'`, [productorId, PROGRAMA_FRIJOL]);
  return true;
}

/**
 * Consulta de nuevo la identidad y escribe los datos oficiales que difieran. No gasta la edición única: el valor viene de la fuente oficial.
 * Deja historial de cada campo y regresa el registro a "enviado". `client` debe estar dentro de una transacción (BEGIN hecho por quien llama).
 */
export async function aplicarDatosOficiales(client: PoolClient, productorId: number, curp: string, usuarioId: number): Promise<CampoPersonal[]> {
  if (!(await estaMarcadoPorDiferencias(client, productorId))) {
    throw new ErrorEdicion(409, 'SIN_DIFERENCIAS', 'Este registro no está marcado por diferencias con RENAPO.');
  }
  const identidad = await consultarIdentidadFrijol(curp);
  if (identidad.tipo !== 'RENAPO' && identidad.tipo !== 'PADRON_SADER') {
    throw new ErrorEdicion(503, 'IDENTIDAD_NO_DISPONIBLE', 'No pudimos consultar RENAPO en este momento. Intenta más tarde.');
  }
  const actual = await leerIdentidadActual(client, productorId, true);
  const aplicados: CampoPersonal[] = [];
  for (const campo of CAMPOS_IDENTIDAD) {
    const oficial = identidad.datos[campo];
    if (!oficial || comparable(actual[campo]) === comparable(oficial)) continue;
    await escribirCampo(client, productorId, campo, String(oficial));
    await registrarCambioSinGastar(client, productorId, campo, actual[campo], oficial, usuarioId, PROGRAMA_FRIJOL);
    aplicados.push(campo);
  }
  await client.query(
    `UPDATE productor_programa SET estatus_registro = 'enviado', actualizado_en = NOW() WHERE productor_id = $1 AND programa = $2`,
    [productorId, PROGRAMA_FRIJOL]);
  return aplicados;
}

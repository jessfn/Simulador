import { useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { api } from '../../services/api';

export interface DiferenciaIdentidad { campo: string; etiqueta: string; capturado: string | null; oficial: string }

const textoDe = (campo: string, valor: string | null) => {
  if (!valor) return '—';
  if (campo === 'sexo') return valor === 'H' ? 'Hombre' : valor === 'M' ? 'Mujer' : valor;
  if (campo === 'fecha_nacimiento' && /^\d{4}-\d{2}-\d{2}/.test(valor)) return valor.slice(0, 10).split('-').reverse().join('/');
  return valor;
};

// Registro marcado porque lo capturado no coincide con RENAPO: muestra qué difiere y deja usar los datos oficiales.
export default function DiferenciasRenapo({ producerId, diferencias, alResolver }: { producerId: number; diferencias: DiferenciaIdentidad[]; alResolver: () => Promise<void> }) {
  const [aplicando, setAplicando] = useState(false);
  const [error, setError] = useState('');

  async function usarDatosOficiales() {
    setAplicando(true); setError('');
    try { await api.frijol.usarDatosOficiales(producerId); await alResolver(); }
    catch (e: unknown) { setError((e as Error).message === 'SIN_CONEXION' ? 'Sin conexión. Intenta de nuevo cuando tengas señal.' : (e as Error).message || 'No se pudieron aplicar los datos de RENAPO'); }
    finally { setAplicando(false); }
  }

  return (
    <section className="rounded-3xl bg-red-50 border border-red-200 p-4" aria-label="Datos distintos a RENAPO">
      <p className="text-[15px] font-bold text-red-800 flex items-start gap-2"><AlertTriangle size={18} className="mt-0.5 flex-shrink-0" /> Los datos capturados no coinciden con RENAPO. La CURP sí es válida.</p>
      {diferencias.length > 0 && (
        <ul className="mt-3 space-y-2">
          {diferencias.map(diferencia => (
            <li key={diferencia.campo} className="rounded-2xl bg-white border border-red-100 px-3.5 py-2.5 text-[14px]">
              <span className="block text-[12px] font-semibold text-slate-500 uppercase tracking-wide">{diferencia.etiqueta.replace(/^(el|la) /, '')}</span>
              <span className="block text-slate-500">Capturado: <span className="line-through">{textoDe(diferencia.campo, diferencia.capturado)}</span></span>
              <span className="block font-semibold text-slate-900">RENAPO: {textoDe(diferencia.campo, diferencia.oficial)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-[13px] text-red-700 mt-3">Usar los datos de RENAPO no gasta la corrección única de cada dato y el registro vuelve a quedar enviado.</p>
      {error && <p role="alert" className="text-[13px] text-red-700 font-medium mt-2">{error}</p>}
      <button onClick={usarDatosOficiales} disabled={aplicando} className="mt-3 w-full min-h-[52px] rounded-2xl bg-red-600 text-white font-bold disabled:opacity-60 flex items-center justify-center gap-2">
        {aplicando ? <><Loader2 size={18} className="animate-spin" /> Aplicando…</> : 'Usar los datos de RENAPO'}
      </button>
    </section>
  );
}

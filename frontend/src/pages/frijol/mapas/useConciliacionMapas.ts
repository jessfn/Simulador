import { useEffect, useState } from 'react';
import { conciliarMapas } from './accesosMapas';
import type { RevisionMapas } from './accesosMapas';

export function useConciliacionMapas(usuario: number | undefined, enLinea: boolean) {
  const [resultado, setResultado] = useState<{ usuario: number; revision?: RevisionMapas; error?: string } | null>(null);
  useEffect(() => {
    if (!enLinea || usuario === undefined) return;
    let vigente = true;
    void conciliarMapas(usuario).then(revision => {
      if (vigente && revision) setResultado({ usuario, revision });
    }).catch((error: unknown) => {
      if (vigente && (!(error instanceof Error) || error.name !== 'AbortError')) {
        setResultado({ usuario, error: error instanceof Error ? error.message : 'Error al consultar tus zonas.' });
      }
    });
    return () => { vigente = false; };
  }, [usuario, enLinea]);
  return enLinea && resultado?.usuario === usuario ? resultado : null;
}

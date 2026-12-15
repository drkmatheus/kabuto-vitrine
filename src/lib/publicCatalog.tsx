/* eslint-disable react-refresh/only-export-components -- contexto e hook moram juntos de propósito */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Catalog } from '@/domain/catalog';
import { loadCatalog } from './catalogClient';

export type PublicCatalogState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; catalog: Catalog };

type Value = { state: PublicCatalogState; reload: () => void };

export const PublicCatalogContext = createContext<Value | null>(null);

/** Carrega o catálogo uma vez e o compartilha entre Início e Cardápio. */
export function PublicCatalogProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PublicCatalogState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });

    loadCatalog(controller.signal)
      .then((result) => {
        setState(result.ok ? { status: 'ready', catalog: result.catalog } : { status: 'error', message: result.message });
      })
      .catch(() => {
        // Abortado ao desmontar: nada a fazer.
      });

    return () => controller.abort();
  }, [attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const value = useMemo(() => ({ state, reload }), [state, reload]);

  return <PublicCatalogContext.Provider value={value}>{children}</PublicCatalogContext.Provider>;
}

export function usePublicCatalog(): Value {
  const value = useContext(PublicCatalogContext);
  if (!value) throw new Error('usePublicCatalog precisa estar dentro de <PublicCatalogProvider>.');
  return value;
}

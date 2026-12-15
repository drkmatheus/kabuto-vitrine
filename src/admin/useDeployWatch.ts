import { useEffect, useState } from 'react';
import { catalogFingerprint, type Catalog } from '@/domain/catalog';
import { loadCatalog } from '@/lib/catalogClient';

/**
 * Acompanha o deploy depois de um commit (T57/T58). O commit no GitHub só
 * significa "publicação solicitada": a vitrine passa a mostrar a nova versão
 * quando o Cloudflare Pages termina o deploy. Para não afirmar isso antes da
 * hora, consultamos o `/catalog.json` público até ele coincidir com o que foi
 * publicado.
 */

export type DeployStatus = 'idle' | 'waiting' | 'live' | 'timeout';

type Options = {
  intervalMs?: number;
  timeoutMs?: number;
  /** Injetável para testes. */
  fetchCatalog?: typeof loadCatalog;
};

export function useDeployWatch(
  expected: Catalog | null,
  { intervalMs = 10_000, timeoutMs = 10 * 60_000, fetchCatalog = loadCatalog }: Options = {},
): DeployStatus {
  const [status, setStatus] = useState<DeployStatus>('idle');

  useEffect(() => {
    if (!expected) {
      setStatus('idle');
      return;
    }

    setStatus('waiting');
    const controller = new AbortController();
    const startedAt = Date.now();
    const target = catalogFingerprint(expected);
    let timer: ReturnType<typeof setTimeout>;

    const check = async () => {
      try {
        // O parâmetro evita qualquer cache intermediário entre o navegador e o edge.
        const result = await fetchCatalog(controller.signal, `/catalog.json?verificacao=${Date.now()}`);
        if (controller.signal.aborted) return;
        if (result.ok && catalogFingerprint(result.catalog) === target) {
          setStatus('live');
          return;
        }
      } catch {
        if (controller.signal.aborted) return;
      }

      if (Date.now() - startedAt >= timeoutMs) {
        setStatus('timeout');
        return;
      }
      timer = setTimeout(check, intervalMs);
    };

    timer = setTimeout(check, Math.min(intervalMs, 5_000));

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [expected, intervalMs, timeoutMs, fetchCatalog]);

  return status;
}

import type { ReactNode } from 'react';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';

/** Esqueleto de carregamento (T20). Anuncia o estado e esconde o desenho dos leitores de tela. */
export function CatalogSkeleton({ count = 3, label = 'Carregando cardápio…' }: { count?: number; label?: string }) {
  return (
    <div aria-busy="true">
      <p role="status" className="sr-only">
        {label}
      </p>
      <div aria-hidden="true" className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="overflow-hidden rounded-2xl border border-line bg-paper shadow-card">
            <div className="aspect-[4/3] animate-pulse bg-cream-100" />
            <div className="space-y-3 p-5">
              <div className="h-5 w-2/3 animate-pulse rounded bg-cream-100" />
              <div className="h-4 w-full animate-pulse rounded bg-cream-100" />
              <div className="h-4 w-1/3 animate-pulse rounded bg-cream-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CatalogError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Alert tone="error">
        <p className="font-semibold">Não foi possível carregar o cardápio</p>
        <p className="mt-1">{message}</p>
      </Alert>
      <div className="text-center">
        <Button variant="dark" onClick={onRetry}>
          Tentar novamente
        </Button>
      </div>
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-dashed border-line bg-paper px-6 py-10 text-center">
      <h3 className="font-display text-xl font-semibold text-ink">{title}</h3>
      {children && <p className="mt-2 text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

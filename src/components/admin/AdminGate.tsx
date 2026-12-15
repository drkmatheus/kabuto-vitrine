import { Outlet } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAdminCatalog } from '@/admin/AdminCatalogProvider';
import { useAuth } from '@/lib/auth';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';

/**
 * Só mostra as páginas do painel depois que a Function confirmou, ao ler o
 * catálogo, que a sessão é válida e autorizada (T41, T62).
 */
export default function AdminGate() {
  const { state, actions } = useAdminCatalog();
  const { user, signOut } = useAuth();

  if (state.phase === 'loading') {
    return <Alert tone="loading">Carregando catálogo…</Alert>;
  }

  if (state.phase === 'error' && state.loadError) {
    const { code, message } = state.loadError;

    if (code === 'forbidden') {
      return (
        <div className="mx-auto max-w-lg rounded-2xl border border-line bg-paper p-8 text-center shadow-card">
          <ShieldAlert className="mx-auto h-10 w-10 text-danger" aria-hidden="true" />
          <h1 className="mt-4 font-display text-2xl font-semibold">Acesso não autorizado</h1>
          <p className="mt-2 text-muted">
            A conta <strong className="text-ink">{user?.email ?? 'atual'}</strong> está autenticada, mas não faz
            parte da lista de administradores deste site.
          </p>
          <Button className="mt-6" onClick={() => void signOut()}>
            Sair
          </Button>
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-lg space-y-4">
        <Alert tone="error">
          <p className="font-semibold">
            {code === 'unauthorized' ? 'Sua sessão expirou' : 'Não foi possível carregar o catálogo'}
          </p>
          <p className="mt-0.5">{message}</p>
        </Alert>
        <div className="flex gap-3">
          {code === 'unauthorized' ? (
            <Button onClick={() => void signOut()}>Entrar novamente</Button>
          ) : (
            <Button onClick={actions.reload}>Tentar novamente</Button>
          )}
        </div>
      </div>
    );
  }

  return <Outlet />;
}

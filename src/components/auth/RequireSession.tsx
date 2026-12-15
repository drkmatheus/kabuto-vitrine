import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';

/**
 * Protege as rotas do painel no frontend (T31): sem sessão, vai para `/login`.
 * Isto melhora a navegação, mas NÃO é segurança: quem decide se alguém pode
 * ler ou publicar é a Pages Function, validando sessão e `ADMIN_USER_IDS`.
 */
export default function RequireSession() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div role="status" className="flex min-h-dvh items-center justify-center gap-3 bg-cream text-muted">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        Verificando sessão…
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}

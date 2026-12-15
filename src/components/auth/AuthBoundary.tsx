import { Outlet } from 'react-router-dom';
import { AuthProvider } from '@/lib/auth';

/**
 * Rota de layout das áreas que precisam de sessão (login, recuperação de senha
 * e painel). Fica fora do bundle principal: o visitante da vitrine pública não
 * baixa o cliente do Supabase nem o código do painel.
 */
export default function AuthBoundary() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  );
}

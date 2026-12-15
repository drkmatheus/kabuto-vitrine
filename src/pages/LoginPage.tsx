import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import AuthShell from '@/components/auth/AuthShell';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';

/** Só aceita destinos internos (evita redirecionar para outro site). */
function safeDestination(from: unknown): string {
  return typeof from === 'string' && /^\/(?!\/)/.test(from) && from !== '/login' ? from : '/admin';
}

export default function LoginPage() {
  useDocumentTitle('Entrar');
  const { status, configured, signIn, requestPasswordReset } = useAuth();
  const location = useLocation();

  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (status === 'authenticated') {
    return <Navigate to={safeDestination((location.state as { from?: unknown } | null)?.from)} replace />;
  }

  const switchMode = (next: 'login' | 'forgot') => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);

    if (mode === 'login') {
      const { error: failure } = await signIn(email, password);
      if (failure) setError(failure);
      // Em caso de sucesso o provedor muda `status` e este componente redireciona.
    } else {
      const { error: failure } = await requestPasswordReset(email);
      if (failure) {
        setError(failure);
      } else {
        // Resposta neutra: não revela se o e-mail está ou não cadastrado.
        setNotice('Se este e-mail estiver cadastrado, enviamos as instruções para redefinir a senha.');
      }
    }
    setSubmitting(false);
  };

  const forgot = mode === 'forgot';

  return (
    <AuthShell
      title={forgot ? 'Recuperar acesso' : 'Acesso administrativo'}
      description={
        forgot
          ? 'Informe o e-mail da sua conta para receber o link de redefinição de senha.'
          : 'Entre com a conta autorizada para gerenciar o cardápio.'
      }
    >
      <form onSubmit={onSubmit} noValidate={false} className="space-y-5">
        {!configured && (
          <Alert tone="warning">
            A autenticação ainda não foi configurada neste ambiente (variáveis{' '}
            <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code>).
          </Alert>
        )}

        <div>
          <label htmlFor="login-email" className="field-label">
            E-mail
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="field"
            aria-describedby={error ? 'login-feedback' : undefined}
          />
        </div>

        {!forgot && (
          <div>
            <label htmlFor="login-password" className="field-label">
              Senha
            </label>
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field"
              aria-describedby={error ? 'login-feedback' : undefined}
            />
            <label className="mt-2 inline-flex min-h-8 cursor-pointer items-center gap-2 text-sm text-muted">
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(e) => setShowPassword(e.target.checked)}
                className="h-4 w-4 accent-crimson"
              />
              Mostrar senha
            </label>
          </div>
        )}

        <div id="login-feedback" className="space-y-3 empty:hidden">
          {error && <Alert tone="error">{error}</Alert>}
          {notice && <Alert tone="success">{notice}</Alert>}
        </div>

        <Button type="submit" disabled={submitting || !configured} className="w-full">
          {submitting ? (forgot ? 'Enviando…' : 'Entrando…') : forgot ? 'Enviar link de recuperação' : 'Entrar'}
        </Button>

        <p className="text-center text-sm">
          <button
            type="button"
            onClick={() => switchMode(forgot ? 'login' : 'forgot')}
            className="min-h-11 rounded-md px-2 font-medium text-crimson-700 underline underline-offset-4 hover:text-ink"
          >
            {forgot ? 'Voltar para o login' : 'Esqueci minha senha'}
          </button>
        </p>
      </form>
    </AuthShell>
  );
}

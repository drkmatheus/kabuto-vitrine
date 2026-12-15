import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import AuthShell from '@/components/auth/AuthShell';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import { buttonStyles } from '@/components/ui/buttonStyles';

const MIN_PASSWORD_LENGTH = 8;

/**
 * Destino do link de recuperação enviado pelo Supabase. O link abre uma sessão
 * temporária; com ela o usuário define a nova senha (T30).
 */
export default function ResetPasswordPage() {
  useDocumentTitle('Redefinir senha');
  const { status, updatePassword } = useAuth();

  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (status === 'loading') {
    return (
      <AuthShell title="Redefinir senha">
        <p role="status" className="flex items-center gap-3 text-muted">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          Verificando o link…
        </p>
      </AuthShell>
    );
  }

  if (status === 'unauthenticated') {
    return (
      <AuthShell title="Link inválido ou expirado">
        <p className="text-muted">
          Não foi possível validar este link de recuperação. Ele pode ter expirado ou já ter sido usado.
        </p>
        <Link to="/login" className={`${buttonStyles('dark')} mt-6 w-full`}>
          Voltar para o login
        </Link>
      </AuthShell>
    );
  }

  if (done) {
    return (
      <AuthShell title="Senha atualizada">
        <Alert tone="success">Sua nova senha foi salva com sucesso.</Alert>
        <Link to="/admin" className={`${buttonStyles('dark')} mt-6 w-full`}>
          Ir para o painel
        </Link>
      </AuthShell>
    );
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`);
      return;
    }
    if (password !== confirmation) {
      setError('As senhas não conferem.');
      return;
    }

    setSubmitting(true);
    const { error: failure } = await updatePassword(password);
    setSubmitting(false);
    if (failure) setError(failure);
    else setDone(true);
  };

  return (
    <AuthShell title="Definir nova senha" description="Escolha uma senha nova para a sua conta.">
      <form onSubmit={onSubmit} className="space-y-5">
        <div>
          <label htmlFor="new-password" className="field-label">
            Nova senha
          </label>
          <input
            id="new-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD_LENGTH}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="field"
            aria-describedby="new-password-hint"
          />
          <p id="new-password-hint" className="field-hint">
            Mínimo de {MIN_PASSWORD_LENGTH} caracteres.
          </p>
        </div>

        <div>
          <label htmlFor="confirm-password" className="field-label">
            Confirmar nova senha
          </label>
          <input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            required
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            className="field"
          />
        </div>

        {error && <Alert tone="error">{error}</Alert>}

        <Button type="submit" disabled={submitting} className="w-full">
          {submitting ? 'Salvando…' : 'Salvar nova senha'}
        </Button>
      </form>
    </AuthShell>
  );
}

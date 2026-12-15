// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext, type AuthValue } from '@/lib/auth';
import { makeAuth } from '@/test/render';
import LoginPage from './LoginPage';

function setup(auth: AuthValue, from?: unknown) {
  render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[{ pathname: '/login', state: from ? { from } : null }]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin" element={<p>painel</p>} />
          <Route path="/admin/categorias" element={<p>categorias</p>} />
          <Route path="/" element={<p>início</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

const unauth = (overrides: Partial<AuthValue> = {}) => makeAuth({ status: 'unauthenticated', user: null, accessToken: null, ...overrides });

describe('LoginPage (T28)', () => {
  it('campos têm rótulo e tipo adequados', () => {
    setup(unauth());
    expect(screen.getByLabelText('E-mail')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Senha')).toHaveAttribute('type', 'password');
  });

  it('envia e-mail e senha digitados', async () => {
    const user = userEvent.setup();
    const signIn = vi.fn().mockResolvedValue({ error: null });
    setup(unauth({ signIn }));

    await user.type(screen.getByLabelText('E-mail'), 'admin@restaurante.com');
    await user.type(screen.getByLabelText('Senha'), 'segredo123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(signIn).toHaveBeenCalledWith('admin@restaurante.com', 'segredo123');
  });

  it('mostra o erro de credenciais de forma compreensível', async () => {
    const user = userEvent.setup();
    setup(unauth({ signIn: async () => ({ error: 'E-mail ou senha incorretos.' }) }));

    await user.type(screen.getByLabelText('E-mail'), 'a@b.com');
    await user.type(screen.getByLabelText('Senha'), 'errada');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.');
  });

  it('permite mostrar a senha', async () => {
    const user = userEvent.setup();
    setup(unauth());
    await user.click(screen.getByRole('checkbox', { name: 'Mostrar senha' }));
    expect(screen.getByLabelText('Senha')).toHaveAttribute('type', 'text');
  });

  it('avisa quando a autenticação não está configurada e bloqueia o envio', () => {
    setup(unauth({ configured: false }));
    expect(screen.getByRole('status')).toHaveTextContent('VITE_SUPABASE_URL');
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeDisabled();
  });

  it('já autenticado: vai para o painel, ou volta à página de origem', () => {
    setup(makeAuth());
    expect(screen.getByText('painel')).toBeInTheDocument();
  });

  it('respeita a página de origem interna', () => {
    setup(makeAuth(), '/admin/categorias');
    expect(screen.getByText('categorias')).toBeInTheDocument();
  });

  it.each(['//evil.example', 'https://evil.example', 'javascript:alert(1)'])(
    'ignora destino externo ou suspeito (%s)',
    (from) => {
      setup(makeAuth(), from);
      expect(screen.getByText('painel')).toBeInTheDocument();
    },
  );
});

describe('recuperação de acesso (T30)', () => {
  it('pede só o e-mail e mostra resposta neutra', async () => {
    const user = userEvent.setup();
    const requestPasswordReset = vi.fn().mockResolvedValue({ error: null });
    setup(unauth({ requestPasswordReset }));

    await user.click(screen.getByRole('button', { name: 'Esqueci minha senha' }));
    expect(screen.queryByLabelText('Senha')).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('E-mail'), 'quem-quer-que-seja@x.com');
    await user.click(screen.getByRole('button', { name: 'Enviar link de recuperação' }));

    expect(requestPasswordReset).toHaveBeenCalledWith('quem-quer-que-seja@x.com');
    expect(await screen.findByRole('status')).toHaveTextContent('Se este e-mail estiver cadastrado');
  });
});

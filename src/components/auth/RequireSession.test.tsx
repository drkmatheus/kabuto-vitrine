// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthContext, type AuthStatus } from '@/lib/auth';
import { makeAuth } from '@/test/render';
import RequireSession from './RequireSession';

function LoginProbe() {
  const { state } = useLocation();
  return <p>tela de login (de: {(state as { from?: string } | null)?.from})</p>;
}

function setup(status: AuthStatus) {
  render(
    <AuthContext.Provider value={makeAuth({ status })}>
      <MemoryRouter initialEntries={['/admin/categorias']}>
        <Routes>
          <Route path="/login" element={<LoginProbe />} />
          <Route path="/admin" element={<RequireSession />}>
            <Route path="categorias" element={<p>área restrita</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('RequireSession (T31/T62)', () => {
  it('visitante sem sessão é enviado para /login, lembrando de onde veio', () => {
    setup('unauthenticated');
    expect(screen.getByText('tela de login (de: /admin/categorias)')).toBeInTheDocument();
    expect(screen.queryByText('área restrita')).not.toBeInTheDocument();
  });

  it('enquanto a sessão é verificada, não mostra a área restrita nem redireciona', () => {
    setup('loading');
    expect(screen.getByRole('status')).toHaveTextContent('Verificando sessão…');
    expect(screen.queryByText('área restrita')).not.toBeInTheDocument();
    expect(screen.queryByText(/tela de login/)).not.toBeInTheDocument();
  });

  it('com sessão, mostra a área restrita', () => {
    setup('authenticated');
    expect(screen.getByText('área restrita')).toBeInTheDocument();
  });
});

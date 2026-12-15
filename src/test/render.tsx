import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext, type AuthValue } from '@/lib/auth';
import { PublicCatalogContext, type PublicCatalogState } from '@/lib/publicCatalog';

export function makeAuth(overrides: Partial<AuthValue> = {}): AuthValue {
  return {
    status: 'authenticated',
    configured: true,
    user: { id: '11111111-1111-4111-8111-111111111111', email: 'admin@restaurante.com' },
    accessToken: 'token-1',
    recovering: false,
    signIn: async () => ({ error: null }),
    signOut: async () => {},
    requestPasswordReset: async () => ({ error: null }),
    updatePassword: async () => ({ error: null }),
    ...overrides,
  };
}

type Options = {
  route?: string;
  auth?: AuthValue;
  catalog?: PublicCatalogState;
  reload?: () => void;
};

/** Renderiza com roteador e, quando pedido, contexto de autenticação e catálogo público. */
export function renderApp(ui: ReactElement, { route = '/', auth, catalog, reload = () => {} }: Options = {}) {
  let tree = (
    <MemoryRouter initialEntries={[route]}>
      <Routes>
        <Route path="*" element={ui} />
      </Routes>
    </MemoryRouter>
  );
  if (catalog) {
    tree = <PublicCatalogContext.Provider value={{ state: catalog, reload }}>{tree}</PublicCatalogContext.Provider>;
  }
  if (auth) tree = <AuthContext.Provider value={auth}>{tree}</AuthContext.Provider>;
  return render(tree);
}

import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import CatalogBoundary from '@/components/layout/CatalogBoundary';
import PublicLayout from '@/components/layout/PublicLayout';
import HomePage from '@/pages/HomePage';
import MenuPage from '@/pages/MenuPage';
import NotFoundPage from '@/pages/NotFoundPage';

// Áreas com autenticação: carregadas só quando visitadas (ver AuthBoundary).
const AuthBoundary = lazy(() => import('@/components/auth/AuthBoundary'));
const RequireSession = lazy(() => import('@/components/auth/RequireSession'));
const LoginPage = lazy(() => import('@/pages/LoginPage'));
const ResetPasswordPage = lazy(() => import('@/pages/ResetPasswordPage'));
const AdminLayout = lazy(() => import('@/components/admin/AdminLayout'));
const AdminProductsPage = lazy(() => import('@/pages/admin/AdminProductsPage'));
const AdminCategoriesPage = lazy(() => import('@/pages/admin/AdminCategoriesPage'));
const AdminPublicationsPage = lazy(() => import('@/pages/admin/AdminPublicationsPage'));

function PageLoading() {
  return (
    <div role="status" className="flex min-h-dvh items-center justify-center gap-3 bg-cream text-muted">
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
      Carregando…
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Routes>
        {/* Vitrine pública */}
        <Route element={<PublicLayout />}>
          <Route element={<CatalogBoundary />}>
            <Route index element={<HomePage />} />
            <Route path="cardapio" element={<MenuPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Acesso e painel */}
        <Route element={<AuthBoundary />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="redefinir-senha" element={<ResetPasswordPage />} />

          {/* T31/T32: a autorização de fato é feita na Function, não aqui. */}
          <Route path="admin" element={<RequireSession />}>
            <Route element={<AdminLayout />}>
              <Route index element={<AdminProductsPage />} />
              <Route path="categorias" element={<AdminCategoriesPage />} />
              <Route path="publicacoes" element={<AdminPublicationsPage />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}

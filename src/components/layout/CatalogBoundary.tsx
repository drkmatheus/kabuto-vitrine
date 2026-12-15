import { Outlet } from 'react-router-dom';
import { PublicCatalogProvider } from '@/lib/publicCatalog';

/** Rota de layout: Início e Cardápio compartilham uma única leitura do catálogo. */
export default function CatalogBoundary() {
  return (
    <PublicCatalogProvider>
      <Outlet />
    </PublicCatalogProvider>
  );
}

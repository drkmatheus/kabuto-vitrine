import { AdminCatalogProvider } from '@/admin/AdminCatalogProvider';
import RouteEffects from '@/components/layout/RouteEffects';
import SkipLink from '@/components/layout/SkipLink';
import AdminGate from './AdminGate';
import AdminHeader from './AdminHeader';
import AdminNav from './AdminNav';
import PublishReviewDialog from './PublishReviewDialog';
import PublishStatus from './PublishStatus';
import UnpublishedBar from './UnpublishedBar';

/**
 * Estrutura do painel. O provider fica aqui, acima das páginas, para que o
 * rascunho sobreviva à navegação entre Produtos, Categorias e Publicações.
 */
export default function AdminLayout() {
  return (
    <AdminCatalogProvider>
      <div className="min-h-dvh bg-cream">
        <SkipLink />
        <RouteEffects />
        <AdminHeader />
        <div className="mx-auto flex max-w-[90rem] flex-col md:min-h-[calc(100dvh-4.25rem)] md:flex-row">
          <AdminNav />
          <main id="conteudo" tabIndex={-1} className="min-w-0 flex-1 space-y-6 px-4 py-8 pb-32 focus:outline-none sm:px-8">
            <PublishStatus />
            <AdminGate />
          </main>
        </div>
        <UnpublishedBar />
        <PublishReviewDialog />
      </div>
    </AdminCatalogProvider>
  );
}

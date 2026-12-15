import { Outlet } from 'react-router-dom';
import DemoNotice from './DemoNotice';
import RouteEffects from './RouteEffects';
import SiteFooter from './SiteFooter';
import SiteHeader from './SiteHeader';
import SkipLink from './SkipLink';

/** Estrutura das páginas públicas: aviso, cabeçalho, conteúdo (`main`) e rodapé. */
export default function PublicLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <RouteEffects />
      <DemoNotice />
      <SiteHeader />
      <main id="conteudo" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}

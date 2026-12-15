import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Acessibilidade na navegação entre rotas (SPA não recarrega a página):
 * rola para o topo ou para a âncora (`#sobre`) e leva o foco ao conteúdo, para
 * que leitores de tela e quem usa teclado percebam a mudança (WCAG 2.4.3).
 *
 * O foco só é movido quando o *caminho* muda: nunca na primeira carga (o
 * primeiro Tab deve alcançar o link "Ir para o conteúdo") e nunca na execução
 * dupla de efeitos do StrictMode.
 */
export default function RouteEffects() {
  const { pathname, hash } = useLocation();
  const lastPathname = useRef<string | null>(null);

  useEffect(() => {
    const pathChanged = lastPathname.current !== null && lastPathname.current !== pathname;
    lastPathname.current = pathname;

    const anchor = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    if (anchor) {
      anchor.scrollIntoView();
      anchor.focus({ preventScroll: true });
      return;
    }

    window.scrollTo(0, 0);
    if (pathChanged) document.getElementById('conteudo')?.focus({ preventScroll: true });
  }, [pathname, hash]);

  return null;
}

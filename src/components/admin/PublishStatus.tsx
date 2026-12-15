import { useEffect, useRef } from 'react';
import { ExternalLink, Loader2 } from 'lucide-react';
import { useAdminCatalog } from '@/admin/AdminCatalogProvider';
import { useAuth } from '@/lib/auth';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';

/**
 * Estado da última operação de publicação (T41/T58). Deixa claro que "salvo no
 * GitHub" é diferente de "vitrine já atualizada".
 */
export default function PublishStatus() {
  const { state, deploy, actions } = useAdminCatalog();
  const { signOut } = useAuth();
  const { publish, rebased } = state;
  const ref = useRef<HTMLDivElement>(null);

  // O status pode aparecer longe da barra de ação; traz-o para a vista.
  useEffect(() => {
    if (publish.kind !== 'idle') ref.current?.scrollIntoView({ block: 'nearest' });
  }, [publish.kind]);

  if (publish.kind === 'idle') return null;

  let content;

  if (publish.kind === 'publishing') {
    content = (
      <Alert tone="loading">
        <p className="font-semibold">Publicando alterações…</p>
        <p className="mt-0.5">Estamos gravando o catálogo no repositório. Não feche esta página.</p>
      </Alert>
    );
  } else if (publish.kind === 'failed') {
    const needsLogin = publish.code === 'unauthorized';
    content = (
      <Alert tone={publish.code === 'conflict' && rebased ? 'warning' : 'error'}>
        <p className="font-semibold">
          {needsLogin
            ? 'Sua sessão expirou'
            : publish.code === 'conflict'
              ? 'Houve uma publicação concorrente'
              : publish.code === 'validation'
                ? 'Alguns dados não passaram na validação'
                : 'Não foi possível publicar'}
        </p>
        <p className="mt-0.5">{publish.message}</p>
        {!rebased && <p className="mt-1">Suas alterações continuam salvas aqui e nada foi perdido.</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {needsLogin && (
            <Button size="sm" variant="dark" onClick={() => void signOut()}>
              Entrar novamente
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={actions.dismissPublishStatus}>
            Dispensar aviso
          </Button>
        </div>
      </Alert>
    );
  } else if (!publish.committed) {
    content = (
      <Alert tone="info">
        <p className="font-semibold">Nada novo para publicar</p>
        <p className="mt-0.5">O catálogo enviado já era igual ao que está publicado.</p>
        <Button size="sm" variant="outline" className="mt-3" onClick={actions.dismissPublishStatus}>
          Dispensar aviso
        </Button>
      </Alert>
    );
  } else {
    content = (
      <Alert tone={deploy === 'timeout' ? 'warning' : 'success'}>
        <p className="font-semibold">
          {deploy === 'live' ? 'Vitrine atualizada!' : 'Alterações salvas com sucesso!'}
        </p>
        {deploy === 'live' && <p className="mt-0.5">A nova versão do cardápio já está no ar.</p>}
        {deploy === 'waiting' && (
          <p className="mt-0.5 flex items-start gap-2">
            <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
            <span>
              O catálogo foi enviado ao repositório e a publicação foi solicitada. A vitrine continua
              mostrando a versão anterior até o deploy terminar; estamos verificando automaticamente.
            </span>
          </p>
        )}
        {deploy === 'timeout' && (
          <p className="mt-0.5">
            O deploy está demorando mais que o normal. As alterações já estão no repositório; confira o
            andamento no Cloudflare Pages.
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {publish.commitUrl && (
            <a
              href={publish.commitUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-md text-sm font-semibold underline underline-offset-4"
            >
              Ver alteração no GitHub
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only">(abre em nova aba)</span>
            </a>
          )}
          <Button size="sm" variant="outline" onClick={actions.dismissPublishStatus}>
            Dispensar aviso
          </Button>
        </div>
      </Alert>
    );
  }

  return <div ref={ref}>{content}</div>;
}

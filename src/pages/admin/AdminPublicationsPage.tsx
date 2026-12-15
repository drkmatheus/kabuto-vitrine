import { useAdminCatalog } from '@/admin/AdminCatalogProvider';
import { diffSections, summarizeDiff } from '@/domain/catalogDraft';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import DiscardChangesButton from '@/components/admin/DiscardChangesButton';
import Button from '@/components/ui/Button';

const STEPS = [
  'Você edita os produtos. As mudanças ficam só em rascunho, neste navegador.',
  'Ao publicar, o painel envia o catálogo ao servidor, que confere sua identidade e permissão.',
  'O servidor grava o catálogo no repositório do GitHub, criando um registro (commit) da mudança.',
  'O Cloudflare Pages detecta o commit e publica a nova versão do site, o que pode levar alguns minutos.',
];

export default function AdminPublicationsPage() {
  useDocumentTitle('Publicações — Administração');
  const { diff, dirty, state, actions } = useAdminCatalog();
  const sections = diffSections(diff);

  return (
    <>
      <div>
        <h1 className="font-display text-3xl font-semibold text-ink">Publicações</h1>
        <p className="mt-1 text-muted">Revise e publique as alterações do catálogo.</p>
      </div>

      <section aria-labelledby="pendentes-titulo" className="rounded-2xl border border-line bg-paper p-6 shadow-card">
        <h2 id="pendentes-titulo" className="font-display text-xl font-semibold">
          Alterações pendentes
        </h2>

        {dirty ? (
          <>
            <p className="mt-1 text-muted">{summarizeDiff(diff)}.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {sections.map((section) => (
                <div key={section.label}>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-crimson-700">
                    {section.label} ({section.items.length})
                  </h3>
                  <ul className="mt-1.5 space-y-1 text-sm">
                    {section.items.map((product) => (
                      <li key={product.id}>{product.name}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button onClick={actions.openReview} disabled={state.publish.kind === 'publishing'}>
                Revisar e publicar
              </Button>
              <DiscardChangesButton />
            </div>
          </>
        ) : (
          <p className="mt-1 text-muted">Nenhuma alteração pendente. O rascunho é igual ao catálogo publicado.</p>
        )}
      </section>

      <section aria-labelledby="como-titulo" className="rounded-2xl border border-line bg-paper p-6 shadow-card">
        <h2 id="como-titulo" className="font-display text-xl font-semibold">
          Como a publicação funciona
        </h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-muted">
          {STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-muted">
          Por isso, depois de publicar, a vitrine pode demorar um pouco para mostrar a novidade. O painel avisa
          quando a nova versão já estiver no ar.
        </p>
      </section>
    </>
  );
}

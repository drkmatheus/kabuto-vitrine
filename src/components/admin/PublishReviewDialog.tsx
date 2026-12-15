import { useId } from 'react';
import { useAdminCatalog } from '@/admin/AdminCatalogProvider';
import { diffSections, summarizeDiff } from '@/domain/catalogDraft';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';

/** Resumo do que será publicado, antes de enviar (T40). */
export default function PublishReviewDialog() {
  const { diff, reviewOpen, state, pendingImages, imageSrc, actions } = useAdminCatalog();
  const titleId = useId();
  const textId = useId();
  const publishing = state.publish.kind === 'publishing';
  const photoPaths = new Set(pendingImages.map((image) => image.path));
  const productsWithNewPhoto = state.working.products.filter((product) => photoPaths.has(product.imagePath));

  return (
    <Dialog
      open={reviewOpen}
      onClose={actions.closeReview}
      labelledBy={titleId}
      describedBy={textId}
      dismissible={!publishing}
    >
      <div className="border-b border-line px-6 py-5">
        <h2 id={titleId} className="font-display text-2xl font-semibold">
          Confirmar publicação
        </h2>
        <p id={textId} className="mt-1 text-sm text-muted">
          {summarizeDiff(diff)}. As alterações serão gravadas no repositório e um novo deploy da vitrine será
          solicitado.
        </p>
      </div>

      <div className="max-h-[50dvh] overflow-y-auto px-6 py-4">
        {diffSections(diff).map((section) => (
          <section key={section.label} className="py-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-crimson-700">
              {section.label} ({section.items.length})
            </h3>
            <ul className="mt-1.5 space-y-1">
              {section.items.map((product) => (
                <li key={product.id} className="flex items-center gap-2 text-sm text-ink">
                  <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-crimson-700" />
                  {product.name}
                </li>
              ))}
            </ul>
          </section>
        ))}

        {pendingImages.length > 0 && (
          <section className="py-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-crimson-700">
              Fotos novas ({pendingImages.length})
            </h3>
            <ul className="mt-1.5 space-y-1.5">
              {productsWithNewPhoto.map((product) => (
                <li key={product.id} className="flex items-center gap-3 text-sm text-ink">
                  <img
                    src={imageSrc(product.imagePath)}
                    alt=""
                    className="h-10 w-12 shrink-0 rounded-md border border-line object-cover"
                  />
                  {product.name}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-line px-6 py-4 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={actions.closeReview} disabled={publishing}>
          Voltar e revisar
        </Button>
        <Button variant="dark" onClick={() => void actions.publish()} disabled={publishing || !diff.hasChanges}>
          {publishing ? 'Publicando…' : 'Publicar agora'}
        </Button>
      </div>
    </Dialog>
  );
}

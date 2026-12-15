import { useAdminCatalog } from '@/admin/AdminCatalogProvider';
import { summarizeDiff } from '@/domain/catalogDraft';
import Button from '@/components/ui/Button';
import DiscardChangesButton from './DiscardChangesButton';

/** Barra fixa com as alterações pendentes e a ação de publicar (T39/T40). */
export default function UnpublishedBar() {
  const { dirty, diff, state, actions } = useAdminCatalog();
  if (!dirty) return null;

  return (
    <div
      role="region"
      aria-label="Alterações não publicadas"
      className="on-dark fixed inset-x-0 bottom-0 z-30 border-t border-crimson/60 bg-night text-onDark shadow-lift"
    >
      <div className="mx-auto flex max-w-[90rem] flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p role="status" className="text-sm">
          <strong className="font-semibold text-crimson-400">Alterações não publicadas:</strong> {summarizeDiff(diff)}
        </p>
        <div className="flex flex-wrap gap-2">
          <DiscardChangesButton variant="outline-accent" />
          <Button variant="primary" onClick={actions.openReview} disabled={state.publish.kind === 'publishing'}>
            Revisar e publicar
          </Button>
        </div>
      </div>
    </div>
  );
}

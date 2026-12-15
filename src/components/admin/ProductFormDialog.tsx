import { useId } from 'react';
import { X } from 'lucide-react';
import type { Category, Product, ProductDraft } from '@/domain/catalog';
import type { StageImageResult } from '@/admin/AdminCatalogProvider';
import Dialog from '@/components/ui/Dialog';
import ProductForm from './ProductForm';

/** `null` = fechado; `create` = novo produto; produto = edição. */
export type EditorTarget = { mode: 'create'; draft: ProductDraft } | { mode: 'edit'; product: Product } | null;

type Props = {
  target: EditorTarget;
  categories: Category[];
  onSave: (id: string | null, draft: ProductDraft) => void;
  onUploadImage: (file: File) => Promise<StageImageResult>;
  imageSrc: (path: string) => string;
  onClose: () => void;
};

export default function ProductFormDialog({ target, categories, onSave, onUploadImage, imageSrc, onClose }: Props) {
  const titleId = useId();
  const isNew = target?.mode === 'create';

  return (
    <Dialog open={target !== null} onClose={onClose} labelledBy={titleId} size="lg">
      {target && (
        <div className="p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <h2 id={titleId} className="font-display text-2xl font-semibold">
              {isNew ? 'Novo produto' : `Editar ${target.mode === 'edit' ? target.product.name : ''}`}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar formulário"
              className="-mr-2 -mt-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-cream-100"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1 text-sm text-muted">
            As alterações ficam em rascunho até você publicar. Nada é gravado agora.
          </p>

          <div className="mt-6">
            <ProductForm
              categories={categories}
              initial={target.mode === 'create' ? target.draft : target.product}
              isNew={isNew}
              onUploadImage={onUploadImage}
              imageSrc={imageSrc}
              onCancel={onClose}
              onSubmit={(draft) => {
                onSave(target.mode === 'edit' ? target.product.id : null, draft);
                onClose();
              }}
            />
          </div>
        </div>
      )}
    </Dialog>
  );
}

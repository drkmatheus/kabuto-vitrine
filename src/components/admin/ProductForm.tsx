import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { StageImageResult } from '@/admin/AdminCatalogProvider';
import { LIMITS, type Category, type ProductDraft } from '@/domain/catalog';
import {
  FORM_FIELD_ORDER,
  toFormValues,
  validateProductForm,
  type ProductFormErrors,
  type ProductFormField,
  type ProductFormValues,
} from '@/domain/productForm';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import PhotoField from './PhotoField';

type Props = {
  categories: Category[];
  initial: ProductDraft;
  isNew: boolean;
  /** Envia a foto escolhida e devolve o caminho a gravar no produto. */
  onUploadImage: (file: File) => Promise<StageImageResult>;
  /** Endereço a exibir para a imagem de um produto (prévia local de fotos ainda não publicadas). */
  imageSrc?: (path: string) => string;
  onSubmit: (draft: ProductDraft) => void;
  onCancel: () => void;
};

const FIELD_LABELS: Record<ProductFormField, string> = {
  name: 'Nome',
  description: 'Descrição',
  categoryId: 'Categoria',
  priceText: 'Preço',
  imagePath: 'Foto do prato',
  sortOrderText: 'Ordem de exibição',
  featured: 'Destaque',
  published: 'Visibilidade',
};

/**
 * Formulário de cadastro/edição (T34/T35). A validação reaproveita o schema do
 * catálogo e mostra uma mensagem por campo, mais um resumo que recebe o foco
 * quando há erros (T38).
 */
export default function ProductForm({
  categories,
  initial,
  isNew,
  onUploadImage,
  imageSrc = (path) => path,
  onSubmit,
  onCancel,
}: Props) {
  const uid = useId();
  const fieldId = (field: ProductFormField) => `${uid}-${field}`;

  const [values, setValues] = useState<ProductFormValues>(() => toFormValues(initial));
  const [errors, setErrors] = useState<ProductFormErrors>({});
  const [attempts, setAttempts] = useState(0);
  const summaryRef = useRef<HTMLDivElement>(null);
  const [uploading, setUploading] = useState(false);

  const errorFields = FORM_FIELD_ORDER.filter((field) => errors[field]);

  // Depois de uma tentativa inválida, o resumo recebe o foco (e é anunciado).
  useEffect(() => {
    if (attempts > 0 && errorFields.length > 0) summaryRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempts]);

  const set = <K extends keyof ProductFormValues>(field: K, value: ProductFormValues[K]) => {
    setValues((current) => ({ ...current, [field]: value }));
    if (errors[field]) {
      setErrors((current) => {
        const next = { ...current };
        delete next[field];
        return next;
      });
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (uploading) return; // o botão já fica desabilitado; isto cobre o Enter no teclado
    const result = validateProductForm(values, categories);
    if (result.ok) {
      onSubmit(result.draft);
      return;
    }
    setErrors(result.errors);
    setAttempts((n) => n + 1);
  };

  const focusField = (field: ProductFormField) => document.getElementById(fieldId(field))?.focus();

  const describedBy = (field: ProductFormField, hint?: boolean) =>
    [errors[field] ? `${fieldId(field)}-erro` : null, hint ? `${fieldId(field)}-dica` : null]
      .filter(Boolean)
      .join(' ') || undefined;

  return (
    <form onSubmit={submit} noValidate>
      {errorFields.length > 0 && (
        // O wrapper só recebe o foco; quem anuncia é o role="alert" do próprio <Alert>.
        <div ref={summaryRef} tabIndex={-1} className="mb-5 focus:outline-none">
          <Alert tone="error">
            <p className="font-semibold">
              {errorFields.length === 1 ? 'Corrija 1 campo:' : `Corrija ${errorFields.length} campos:`}
            </p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {errorFields.map((field) => (
                <li key={field}>
                  <a
                    href={`#${fieldId(field)}`}
                    className="underline underline-offset-2"
                    onClick={(event) => {
                      event.preventDefault();
                      focusField(field);
                    }}
                  >
                    {FIELD_LABELS[field]}
                  </a>
                  : {errors[field]}
                </li>
              ))}
            </ul>
          </Alert>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor={fieldId('name')} className="field-label">
            Nome <span aria-hidden="true">*</span>
            <span className="sr-only">(obrigatório)</span>
          </label>
          <input
            id={fieldId('name')}
            type="text"
            value={values.name}
            maxLength={LIMITS.maxNameLength}
            onChange={(e) => set('name', e.target.value)}
            className="field"
            required
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={describedBy('name')}
            autoComplete="off"
          />
          {errors.name && (
            <p id={`${fieldId('name')}-erro`} className="field-error">
              {errors.name}
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor={fieldId('description')} className="field-label">
            Descrição <span aria-hidden="true">*</span>
            <span className="sr-only">(obrigatório)</span>
          </label>
          <textarea
            id={fieldId('description')}
            rows={4}
            value={values.description}
            onChange={(e) => set('description', e.target.value)}
            className="field resize-y"
            required
            aria-invalid={errors.description ? true : undefined}
            aria-describedby={describedBy('description', true)}
          />
          <p id={`${fieldId('description')}-dica`} className="field-hint">
            {values.description.length} de {LIMITS.maxDescriptionLength} caracteres
          </p>
          {errors.description && (
            <p id={`${fieldId('description')}-erro`} className="field-error">
              {errors.description}
            </p>
          )}
        </div>

        <div>
          <label htmlFor={fieldId('categoryId')} className="field-label">
            Categoria <span aria-hidden="true">*</span>
            <span className="sr-only">(obrigatório)</span>
          </label>
          <select
            id={fieldId('categoryId')}
            value={values.categoryId}
            onChange={(e) => set('categoryId', e.target.value)}
            className="field"
            required
            aria-invalid={errors.categoryId ? true : undefined}
            aria-describedby={describedBy('categoryId')}
          >
            <option value="">Selecione…</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          {errors.categoryId && (
            <p id={`${fieldId('categoryId')}-erro`} className="field-error">
              {errors.categoryId}
            </p>
          )}
        </div>

        <div>
          <label htmlFor={fieldId('priceText')} className="field-label">
            Preço (R$)
          </label>
          <input
            id={fieldId('priceText')}
            type="text"
            inputMode="decimal"
            value={values.priceText}
            onChange={(e) => set('priceText', e.target.value)}
            className="field"
            placeholder="34,90"
            aria-invalid={errors.priceText ? true : undefined}
            aria-describedby={describedBy('priceText', true)}
            autoComplete="off"
          />
          <p id={`${fieldId('priceText')}-dica`} className="field-hint">
            Opcional. Deixe em branco para não exibir preço.
          </p>
          {errors.priceText && (
            <p id={`${fieldId('priceText')}-erro`} className="field-error">
              {errors.priceText}
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <PhotoField
            id={fieldId('imagePath')}
            value={values.imagePath}
            src={imageSrc(values.imagePath.trim())}
            error={errors.imagePath}
            onUpload={onUploadImage}
            onChange={(path) => set('imagePath', path)}
            onBusyChange={setUploading}
          />
        </div>

        <div>
          <label htmlFor={fieldId('sortOrderText')} className="field-label">
            Ordem de exibição
          </label>
          <input
            id={fieldId('sortOrderText')}
            type="number"
            inputMode="numeric"
            min={0}
            max={LIMITS.maxSortOrder}
            step={1}
            value={values.sortOrderText}
            onChange={(e) => set('sortOrderText', e.target.value)}
            className="field"
            aria-invalid={errors.sortOrderText ? true : undefined}
            aria-describedby={describedBy('sortOrderText', true)}
          />
          <p id={`${fieldId('sortOrderText')}-dica`} className="field-hint">
            Números menores aparecem primeiro.
          </p>
          {errors.sortOrderText && (
            <p id={`${fieldId('sortOrderText')}-erro`} className="field-error">
              {errors.sortOrderText}
            </p>
          )}
        </div>

        <fieldset className="space-y-2">
          <legend className="field-label">Exibição na vitrine</legend>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input
              id={fieldId('published')}
              type="checkbox"
              checked={values.published}
              onChange={(e) => set('published', e.target.checked)}
              className="h-5 w-5 accent-crimson"
            />
            Visível na vitrine
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input
              id={fieldId('featured')}
              type="checkbox"
              checked={values.featured}
              onChange={(e) => set('featured', e.target.checked)}
              className="h-5 w-5 accent-crimson"
            />
            Mostrar em “Nossos destaques”
          </label>
        </fieldset>
      </div>

      <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" variant="dark" disabled={uploading}>
          {isNew ? 'Adicionar ao rascunho' : 'Salvar no rascunho'}
        </Button>
      </div>
    </form>
  );
}

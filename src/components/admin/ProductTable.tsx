import { Eye, EyeOff, ImageOff, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Product } from '@/domain/catalog';
import { formatPrice } from '@/domain/price';
import StatusPills from './StatusPills';

export type ProductRow = {
  product: Product;
  categoryName: string;
  isNew: boolean;
  changed: boolean;
};

type Props = {
  rows: ProductRow[];
  /** Endereço a exibir para a imagem de um produto (prévia local de fotos ainda não publicadas). */
  imageSrc: (path: string) => string;
  /** Desabilita as ações enquanto uma publicação está em andamento. */
  disabled: boolean;
  onEdit: (product: Product) => void;
  onToggle: (product: Product) => void;
  onRemove: (product: Product) => void;
};

const iconButton =
  'inline-flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-cream-100 disabled:cursor-not-allowed disabled:opacity-50';

function Thumb({ src }: { src: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-cream-100">
      {broken ? (
        <ImageOff className="h-5 w-5 text-muted" aria-hidden="true" />
      ) : (
        <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setBroken(true)} />
      )}
    </div>
  );
}

function Actions({
  product,
  disabled,
  onEdit,
  onToggle,
  onRemove,
}: Omit<Props, 'rows' | 'imageSrc'> & { product: Product }) {
  return (
    <div className="flex items-center gap-1">
      <button type="button" className={iconButton} disabled={disabled} onClick={() => onEdit(product)} aria-label={`Editar ${product.name}`}>
        <Pencil className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        className={iconButton}
        disabled={disabled}
        onClick={() => onToggle(product)}
        aria-label={product.published ? `Ocultar ${product.name} da vitrine` : `Exibir ${product.name} na vitrine`}
      >
        {product.published ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
      </button>
      <button
        type="button"
        className={`${iconButton} text-danger hover:bg-danger-soft`}
        disabled={disabled}
        onClick={() => onRemove(product)}
        aria-label={`Excluir ${product.name}`}
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function ProductName({ product }: { product: Product }) {
  const price = formatPrice(product.price);
  return (
    <div className="min-w-0">
      <p className="font-semibold text-ink">{product.name}</p>
      {price && (
        <p className="text-sm text-crimson-700">
          <span className="sr-only">Preço: </span>
          {price}
        </p>
      )}
    </div>
  );
}

/**
 * Lista de produtos. Em telas largas é uma tabela real (cabeçalhos associados);
 * em telas estreitas vira uma lista de cartões, sem rolagem horizontal.
 */
export default function ProductTable({ rows, imageSrc, disabled, onEdit, onToggle, onRemove }: Props) {
  const actions = { disabled, onEdit, onToggle, onRemove };

  return (
    <>
      <div className="hidden overflow-hidden rounded-2xl border border-line bg-paper shadow-card md:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Produtos do catálogo</caption>
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
              <th scope="col" className="px-5 py-3 font-semibold">Produto</th>
              <th scope="col" className="px-5 py-3 font-semibold">Categoria</th>
              <th scope="col" className="px-5 py-3 font-semibold">Status</th>
              <th scope="col" className="px-5 py-3 text-right font-semibold">Ações</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ product, categoryName, isNew, changed }) => (
              <tr key={product.id} className="border-b border-line/70 last:border-0">
                <th scope="row" className="px-5 py-3 font-normal">
                  <div className="flex items-center gap-3">
                    <Thumb src={imageSrc(product.imagePath)} />
                    <ProductName product={product} />
                  </div>
                </th>
                <td className="px-5 py-3 text-muted">{categoryName}</td>
                <td className="px-5 py-3">
                  <StatusPills published={product.published} featured={product.featured} isNew={isNew} changed={changed} />
                </td>
                <td className="px-5 py-3">
                  <div className="flex justify-end">
                    <Actions product={product} {...actions} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-3 md:hidden" aria-label="Produtos do catálogo">
        {rows.map(({ product, categoryName, isNew, changed }) => (
          <li key={product.id} className="rounded-2xl border border-line bg-paper p-4 shadow-card">
            <div className="flex items-center gap-3">
              <Thumb src={imageSrc(product.imagePath)} />
              <div className="min-w-0 flex-1">
                <ProductName product={product} />
                <p className="text-sm text-muted">{categoryName}</p>
              </div>
            </div>
            <div className="mt-3">
              <StatusPills published={product.published} featured={product.featured} isNew={isNew} changed={changed} />
            </div>
            <div className="mt-3 border-t border-line pt-2">
              <Actions product={product} {...actions} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

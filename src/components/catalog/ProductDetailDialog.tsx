import { X } from 'lucide-react';
import type { Category, Product } from '@/domain/catalog';
import { formatPrice } from '@/domain/price';
import Dialog from '@/components/ui/Dialog';
import ProductImage from './ProductImage';

type Props = {
  product: Product | null;
  category?: Category;
  onClose: () => void;
};

/** Detalhes completos do produto (T19), em diálogo modal acessível. */
export default function ProductDetailDialog({ product, category, onClose }: Props) {
  const price = product ? formatPrice(product.price) : null;

  return (
    <Dialog open={product !== null} onClose={onClose} labelledBy="detalhe-titulo" describedBy="detalhe-descricao">
      {product && (
        <>
          <div className="relative aspect-[4/3] overflow-hidden">
            <ProductImage src={product.imagePath} name={product.name} eager className="h-full w-full" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar detalhes"
              className="absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-paper text-ink shadow-card transition-colors hover:bg-cream-100"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="p-6">
            {category && (
              <p className="text-xs font-semibold uppercase tracking-widest text-crimson-700">{category.name}</p>
            )}
            <h2 id="detalhe-titulo" className="mt-1 font-display text-2xl font-semibold text-ink">
              {product.name}
            </h2>
            <p id="detalhe-descricao" className="mt-3 leading-relaxed text-muted">
              {product.description}
            </p>
            {price && (
              <p className="mt-5 text-xl font-bold text-crimson-700">
                <span className="sr-only">Preço: </span>
                {price}
              </p>
            )}
          </div>
        </>
      )}
    </Dialog>
  );
}

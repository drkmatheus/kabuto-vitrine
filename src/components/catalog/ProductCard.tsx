import { ArrowRight } from 'lucide-react';
import type { Product } from '@/domain/catalog';
import { formatPrice } from '@/domain/price';
import ProductImage from './ProductImage';

type Props = {
  product: Product;
  onOpen: (product: Product) => void;
};

/**
 * Cartão de produto. Não há carrinho nem pedido (fora do escopo): o botão
 * redondo abre os detalhes do item.
 */
export default function ProductCard({ product, onOpen }: Props) {
  const price = formatPrice(product.price);
  const titleId = `produto-${product.id}`;

  return (
    <article
      aria-labelledby={titleId}
      className="group flex w-full flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-card transition-shadow hover:shadow-lift"
    >
      <div className="relative aspect-[4/3] overflow-hidden">
        <ProductImage
          src={product.imagePath}
          name={product.name}
          className="h-full w-full transition-transform duration-500 group-hover:scale-105"
        />
        {product.featured && (
          <span className="absolute left-3 top-3 rounded-full bg-paper px-3 py-1 text-xs font-semibold text-ink shadow-card">
            Destaque
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <h3 id={titleId} className="font-display text-lg font-semibold leading-snug text-ink">
          {product.name}
        </h3>
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted">{product.description}</p>

        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          {price ? (
            <p className="text-base font-bold text-crimson-700">
              <span className="sr-only">Preço: </span>
              {price}
            </p>
          ) : (
            <span aria-hidden="true" />
          )}
          <button
            type="button"
            onClick={() => onOpen(product)}
            aria-label={`Ver detalhes de ${product.name}`}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-crimson/10 text-crimson-700 transition-colors hover:bg-crimson hover:text-paper"
          >
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}

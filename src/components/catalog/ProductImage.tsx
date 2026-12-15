import { useState } from 'react';
import { ImageOff } from 'lucide-react';

type Props = {
  src: string;
  name: string;
  className?: string;
  eager?: boolean;
};

/** Imagem do produto com alternativa visível e acessível quando não carrega (T12). */
export default function ProductImage({ src, name, className = '', eager = false }: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (failedSrc === src) {
    return (
      <div
        role="img"
        aria-label={`Imagem de ${name} indisponível`}
        className={`flex flex-col items-center justify-center gap-2 bg-cream-100 text-muted ${className}`}
      >
        <ImageOff className="h-8 w-8" aria-hidden="true" />
        <span className="text-xs font-medium">Imagem indisponível</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`Imagem de ${name}`}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      width={800}
      height={600}
      onError={() => setFailedSrc(src)}
      className={`bg-cream-100 object-cover ${className}`}
    />
  );
}

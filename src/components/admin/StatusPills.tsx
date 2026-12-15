import { Eye, EyeOff, Star } from 'lucide-react';

type Props = {
  published: boolean;
  featured?: boolean;
  isNew?: boolean;
  changed?: boolean;
};

const pill = 'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold';

/**
 * Situação de um produto. Toda informação aparece em texto (e ícone), nunca só
 * por cor (WCAG 1.4.1).
 */
export default function StatusPills({ published, featured, isNew, changed }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {published ? (
        <span className={`${pill} bg-leaf-soft text-leaf`}>
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          Publicado
        </span>
      ) : (
        <span className={`${pill} bg-cream-100 text-muted ring-1 ring-inset ring-line`}>
          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
          Oculto
        </span>
      )}
      {featured && (
        <span className={`${pill} bg-cream-100 text-crimson-700 ring-1 ring-inset ring-line`}>
          <Star className="h-3.5 w-3.5" aria-hidden="true" />
          Destaque
        </span>
      )}
      {isNew && <span className={`${pill} bg-warning-soft text-warning`}>Novo (não publicado)</span>}
      {changed && <span className={`${pill} bg-warning-soft text-warning`}>Editado (não publicado)</span>}
    </div>
  );
}

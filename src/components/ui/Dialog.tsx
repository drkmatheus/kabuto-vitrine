import { useEffect, useRef, type ReactNode } from 'react';

type Props = {
  open: boolean;
  onClose: () => void;
  /** `id` do título dentro do diálogo; vira o nome acessível. */
  labelledBy: string;
  describedBy?: string;
  size?: 'sm' | 'md' | 'lg';
  /** `false` impede fechar com Esc ou clique fora (ex.: enquanto publica). */
  dismissible?: boolean;
  children: ReactNode;
};

const widths = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl' } as const;

/**
 * Diálogo modal sobre o elemento nativo `<dialog>`: o navegador prende o foco,
 * trata a tecla Esc, torna o resto da página inerte e devolve o foco ao elemento
 * que o abriu. O conteúdo só é montado enquanto aberto, o que reinicia
 * formulários a cada abertura.
 */
export default function Dialog({
  open,
  onClose,
  labelledBy,
  describedBy,
  size = 'md',
  dismissible = true,
  children,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const openRef = useRef(open);

  useEffect(() => {
    openRef.current = open;
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      // Esc: cancela o fechamento nativo quando o diálogo não pode ser dispensado.
      onCancel={(event) => {
        if (!dismissible) event.preventDefault();
      }}
      // Evita avisar o pai quando foi ele mesmo que mandou fechar.
      onClose={() => {
        if (openRef.current) onClose();
      }}
      // O clique no fundo (::backdrop) chega com o próprio <dialog> como alvo.
      onClick={(event) => {
        if (dismissible && event.target === event.currentTarget) onClose();
      }}
      className={`m-auto w-[calc(100vw-2rem)] ${widths[size]} max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-line bg-cream p-0 text-ink shadow-lift backdrop:bg-night/70 backdrop:backdrop-blur-sm`}
    >
      {open ? children : null}
    </dialog>
  );
}

import { useId, type ReactNode } from 'react';
import Button from './Button';
import Dialog from './Dialog';

type Props = {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** `danger` pinta o botão de confirmar de vermelho (ação destrutiva). */
  tone?: 'danger' | 'neutral';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Confirmação antes de uma ação irreversível (T36). */
export default function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancelar',
  tone = 'neutral',
  busy = false,
  onConfirm,
  onCancel,
}: Props) {
  const titleId = useId();
  const textId = useId();

  return (
    <Dialog open={open} onClose={onCancel} labelledBy={titleId} describedBy={textId} size="sm" dismissible={!busy}>
      <div className="p-6">
        <h2 id={titleId} className="font-display text-xl font-semibold">
          {title}
        </h2>
        <div id={textId} className="mt-2 text-sm leading-relaxed text-muted">
          {children}
        </div>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'dark'} onClick={onConfirm} disabled={busy}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

import { useState } from 'react';
import { useAdminCatalog } from '@/admin/AdminCatalogProvider';
import Button from '@/components/ui/Button';
import type { ButtonVariant } from '@/components/ui/buttonStyles';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

/** Descarta o rascunho depois de confirmar (nada foi gravado até aqui). */
export default function DiscardChangesButton({ variant = 'outline' }: { variant?: ButtonVariant }) {
  const { state, actions } = useAdminCatalog();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)} disabled={state.publish.kind === 'publishing'}>
        Descartar alterações
      </Button>
      <ConfirmDialog
        open={open}
        title="Descartar alterações?"
        confirmLabel="Descartar"
        tone="danger"
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          actions.discard();
          setOpen(false);
        }}
      >
        Todas as alterações ainda não publicadas serão perdidas e o catálogo voltará à versão publicada.
      </ConfirmDialog>
    </>
  );
}

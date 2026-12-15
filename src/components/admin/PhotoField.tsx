import { useRef, useState, type ChangeEvent } from 'react';
import { ImageOff, ImagePlus, LoaderCircle } from 'lucide-react';
import type { StageImageResult } from '@/admin/AdminCatalogProvider';
import { IMAGE_PATH_PATTERN } from '@/domain/catalog';
import Button from '@/components/ui/Button';

type Props = {
  /** Id do botão: o resumo de erros do formulário leva o foco até ele. */
  id: string;
  /** Caminho atual da imagem do produto (vazio = ainda sem foto). */
  value: string;
  /** Endereço a exibir para `value`: a prévia local, se a foto ainda não está no site. */
  src: string;
  /** Erro de validação do campo (ex.: "Escolha uma foto do prato."). */
  error?: string;
  onUpload: (file: File) => Promise<StageImageResult>;
  onChange: (path: string) => void;
  /** Avisa o formulário enquanto o envio está em andamento. */
  onBusyChange: (busy: boolean) => void;
};

/**
 * Campo "Foto do prato": escolher um arquivo, ver a prévia e pronto. A foto é
 * reduzida e enviada na hora, mas só vai para o site quando o administrador
 * publica as alterações (como todo o resto do rascunho).
 */
export default function PhotoField({ id, value, src, error, onUpload, onChange, onBusyChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);

  const hintId = `${id}-dica`;
  const statusId = `${id}-status`;
  const errorId = `${id}-erro`;
  const labelId = `${id}-rotulo`;
  const canPreview = IMAGE_PATH_PATTERN.test(value.trim()) && brokenSrc !== src;

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Sem isso, escolher o mesmo arquivo de novo não dispararia o evento.
    event.target.value = '';
    if (!file) return;

    setUploadError(null);
    setReady(false);
    setBusy(true);
    onBusyChange(true);
    try {
      const result = await onUpload(file);
      if (result.ok) {
        onChange(result.path);
        setReady(true);
      } else {
        setUploadError(result.message);
      }
    } catch {
      setUploadError('Não foi possível enviar a foto. Tente novamente.');
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  };

  const describedBy = [hintId, statusId, error ? errorId : null].filter(Boolean).join(' ');

  return (
    <div role="group" aria-labelledby={labelId}>
      <span id={labelId} className="field-label">
        Foto do prato <span aria-hidden="true">*</span>
        <span className="sr-only">(obrigatório)</span>
      </span>

      <div className="flex items-start gap-4">
        <div className="grid h-24 w-28 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-cream-100">
          {canPreview ? (
            <img
              src={src}
              alt="Pré-visualização da foto do prato"
              className="h-full w-full object-cover"
              onError={() => setBrokenSrc(src)}
            />
          ) : (
            <ImageOff className="h-6 w-6 text-muted" aria-hidden="true" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          {/* O botão abre o seletor; o input em si fica fora da navegação por teclado. */}
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            hidden
            tabIndex={-1}
            aria-hidden="true"
            data-testid="photo-input"
            onChange={(event) => void handleFile(event)}
          />
          <Button
            id={id}
            variant="outline"
            size="sm"
            aria-disabled={busy || undefined}
            aria-describedby={describedBy}
            className="aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
            onClick={() => {
              // aria-disabled (e não disabled) mantém o foco no botão durante o envio.
              if (!busy) inputRef.current?.click();
            }}
          >
            {busy ? (
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
            )}
            {busy ? 'Enviando…' : value ? 'Trocar foto' : 'Escolher foto'}
          </Button>

          <p id={hintId} className="field-hint">
            JPG, PNG ou WebP. A foto é reduzida automaticamente para carregar rápido.
          </p>
          <p id={statusId} role="status" className="field-hint">
            {busy ? 'Enviando a foto…' : ready ? 'Foto pronta. Ela só vai para o site quando você publicar.' : ''}
          </p>
          {uploadError && (
            <p role="alert" className="field-error">
              {uploadError}
            </p>
          )}
          {error && (
            <p id={errorId} className="field-error">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

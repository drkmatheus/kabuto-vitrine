import { IMAGE_UPLOAD } from '@/domain/publishContract';

/**
 * Prepara a foto escolhida no painel antes do envio: lê a imagem, reduz e a
 * regrava como JPEG até caber na meta de tamanho.
 *
 * Quem administra o cardápio não precisa saber de formato nem de tamanho: uma
 * foto de celular de vários MB vira um JPEG leve, que carrega rápido na
 * vitrine. Regravar também descarta os metadados da câmera (inclusive a
 * localização GPS, que não deve ir para um repositório).
 *
 * As partes puras (`checkPhotoFile`, `fitWithin`, `compressToTarget`) são
 * testadas; `preparePhoto` usa canvas e só roda no navegador.
 */

export const PHOTO = {
  /** Foto escolhida acima disso é recusada antes de ser decodificada. */
  maxInputBytes: 25 * 1024 * 1024,
  /** Meta de tamanho do JPEG, com folga sob o limite do servidor. */
  targetBytes: 300 * 1024,
  /** Maior lado, em pixels, do mais ao menos detalhado (o menor serve ao celular com folga). */
  sides: [1200, 960, 768, 600],
  /** Qualidade JPEG tentada em cada tamanho, da melhor à mais comprimida. */
  qualities: [0.86, 0.78, 0.7, 0.62, 0.55],
} as const;

export type PhotoCheck = { ok: true } | { ok: false; message: string };

const FORMATS_HINT = 'Use uma foto em JPG, PNG ou WebP.';

/** Confere o arquivo escolhido (tipo e tamanho) antes de decodificá-lo. */
export function checkPhotoFile(file: { type: string; size: number }): PhotoCheck {
  if (file.size === 0) return { ok: false, message: 'O arquivo está vazio. Escolha outra foto.' };
  if (file.type === 'image/svg+xml') {
    return { ok: false, message: `Arquivos SVG não são aceitos como foto. ${FORMATS_HINT}` };
  }
  if (!file.type.startsWith('image/')) {
    return { ok: false, message: `Esse arquivo não é uma imagem. ${FORMATS_HINT}` };
  }
  if (file.size > PHOTO.maxInputBytes) {
    const mb = Math.round(PHOTO.maxInputBytes / (1024 * 1024));
    return { ok: false, message: `A foto é muito grande (máximo de ${mb} MB). Escolha outra.` };
  }
  return { ok: true };
}

/** Reduz as dimensões para que o maior lado caiba em `maxSide`, mantendo a proporção. Nunca amplia. */
export function fitWithin(width: number, height: number, maxSide: number): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export type JpegEncoder = (width: number, height: number, quality: number) => Promise<Blob | null>;

/**
 * Procura o primeiro JPEG dentro da meta de tamanho, começando pela maior
 * dimensão e melhor qualidade. Se nenhuma combinação chega à meta, devolve a
 * menor que ainda cabe no limite do servidor; se nem essa cabe, `null`.
 */
export async function compressToTarget(
  size: { width: number; height: number },
  encode: JpegEncoder,
): Promise<Blob | null> {
  let smallest: Blob | null = null;
  const tried = new Set<string>();

  for (const side of PHOTO.sides) {
    const { width, height } = fitWithin(size.width, size.height, side);
    const key = `${width}x${height}`;
    if (tried.has(key)) continue; // foto pequena: vários "lados" dão as mesmas dimensões
    tried.add(key);

    for (const quality of PHOTO.qualities) {
      const blob = await encode(width, height, quality);
      if (!blob) return null;
      if (blob.size <= PHOTO.targetBytes) return blob;
      if (!smallest || blob.size < smallest.size) smallest = blob;
    }
  }
  return smallest !== null && smallest.size <= IMAGE_UPLOAD.maxBytes ? smallest : null;
}

export type PreparedPhoto =
  | { ok: true; blob: Blob; /** Prévia local (a CSP libera `data:` e não libera `blob:`). */ dataUrl: string }
  | { ok: false; message: string };

function encodeJpeg(bitmap: ImageBitmap, width: number, height: number, quality: number): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return Promise.resolve(null);
  // JPEG não tem transparência: sem o fundo, um PNG transparente ficaria preto.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, width, height);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

/** Aplica a orientação da câmera (EXIF); navegadores antigos não conhecem a opção. */
async function decode(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    return createImageBitmap(file);
  }
}

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Lê, reduz e regrava a foto como JPEG. Nunca lança: o erro volta como mensagem para a tela. */
export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  const check = checkPhotoFile(file);
  if (!check.ok) return check;

  let bitmap: ImageBitmap;
  try {
    bitmap = await decode(file);
  } catch {
    return { ok: false, message: `Não foi possível abrir essa imagem. ${FORMATS_HINT}` };
  }

  try {
    const blob = await compressToTarget(bitmap, (width, height, quality) => encodeJpeg(bitmap, width, height, quality));
    if (!blob) {
      return { ok: false, message: 'Não foi possível reduzir essa foto o bastante. Tente uma foto menos detalhada.' };
    }
    return { ok: true, blob, dataUrl: await toDataUrl(blob) };
  } catch {
    return { ok: false, message: 'Não foi possível preparar essa foto. Tente novamente ou escolha outra.' };
  } finally {
    bitmap.close();
  }
}

import { describe, expect, it, vi } from 'vitest';
import { IMAGE_UPLOAD } from '@/domain/publishContract';
import { PHOTO, checkPhotoFile, compressToTarget, fitWithin, type JpegEncoder } from './imageProcessing';

const blobOf = (bytes: number) => new Blob([new Uint8Array(bytes)], { type: 'image/jpeg' });

describe('checkPhotoFile', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/heic'])('aceita %s', (type) => {
    expect(checkPhotoFile({ type, size: 1_000_000 })).toEqual({ ok: true });
  });

  it('recusa SVG (pode carregar script) com uma mensagem clara', () => {
    const result = checkPhotoFile({ type: 'image/svg+xml', size: 500 });
    expect(result).toMatchObject({ ok: false });
    if (!result.ok) expect(result.message).toMatch(/SVG/);
  });

  it.each(['application/pdf', 'text/plain', 'video/mp4', ''])('recusa tipo %j', (type) => {
    const result = checkPhotoFile({ type, size: 1000 });
    expect(result).toMatchObject({ ok: false });
    if (!result.ok) expect(result.message).toMatch(/não é uma imagem/);
  });

  it('recusa arquivo vazio e arquivo grande demais', () => {
    expect(checkPhotoFile({ type: 'image/jpeg', size: 0 })).toMatchObject({ ok: false });
    const tooBig = checkPhotoFile({ type: 'image/jpeg', size: PHOTO.maxInputBytes + 1 });
    expect(tooBig).toMatchObject({ ok: false });
    if (!tooBig.ok) expect(tooBig.message).toContain('25 MB');
    expect(checkPhotoFile({ type: 'image/jpeg', size: PHOTO.maxInputBytes })).toEqual({ ok: true });
  });
});

describe('fitWithin', () => {
  it('reduz pelo maior lado e mantém a proporção', () => {
    expect(fitWithin(4000, 3000, 1200)).toEqual({ width: 1200, height: 900 });
    expect(fitWithin(3000, 4000, 1200)).toEqual({ width: 900, height: 1200 });
    expect(fitWithin(3000, 3000, 1200)).toEqual({ width: 1200, height: 1200 });
  });

  it('nunca amplia uma imagem pequena', () => {
    expect(fitWithin(800, 600, 1200)).toEqual({ width: 800, height: 600 });
  });

  it('nunca produz dimensão zero (imagem muito alongada)', () => {
    expect(fitWithin(10000, 2, 600)).toEqual({ width: 600, height: 1 });
  });
});

describe('compressToTarget', () => {
  it('devolve já na primeira tentativa quando cabe na meta (maior tamanho, melhor qualidade)', async () => {
    const encode = vi.fn<JpegEncoder>(async () => blobOf(100 * 1024));
    const result = await compressToTarget({ width: 4000, height: 3000 }, encode);

    expect(result?.size).toBe(100 * 1024);
    expect(encode).toHaveBeenCalledTimes(1);
    expect(encode).toHaveBeenCalledWith(1200, 900, PHOTO.qualities[0]);
  });

  it('baixa a qualidade antes de reduzir as dimensões', async () => {
    // Só a qualidade mais baixa atinge a meta.
    const lowest = PHOTO.qualities.at(-1)!;
    const encode = vi.fn<JpegEncoder>(async (_w, _h, quality) => blobOf(quality <= lowest ? 200 * 1024 : 500 * 1024));
    const result = await compressToTarget({ width: 4000, height: 3000 }, encode);

    expect(result?.size).toBe(200 * 1024);
    expect(new Set(encode.mock.calls.map(([w]) => w))).toEqual(new Set([1200])); // dimensão intacta
  });

  it('reduz as dimensões quando a qualidade sozinha não basta', async () => {
    // O tamanho do arquivo cresce com a área: só 768 px de lado fica abaixo da meta.
    const encode = vi.fn<JpegEncoder>(async (w) => blobOf(w <= 768 ? 250 * 1024 : 600 * 1024));
    const result = await compressToTarget({ width: 4000, height: 3000 }, encode);

    expect(result?.size).toBe(250 * 1024);
    expect(encode.mock.calls.at(-1)?.[0]).toBe(768);
  });

  it('foto pequena não repete tentativas com as mesmas dimensões', async () => {
    const encode = vi.fn<JpegEncoder>(async () => blobOf(PHOTO.targetBytes + 1));
    await compressToTarget({ width: 500, height: 400 }, encode);
    // Uma única dimensão (500×400) × todas as qualidades.
    expect(encode).toHaveBeenCalledTimes(PHOTO.qualities.length);
  });

  it('se nada chega à meta mas algo cabe no limite do servidor, usa o menor', async () => {
    const sizes = [380, 390, 370, 395, 385].map((kb) => kb * 1024);
    let call = 0;
    const encode = vi.fn<JpegEncoder>(async () => blobOf(sizes[call++ % sizes.length]!));
    const result = await compressToTarget({ width: 500, height: 400 }, encode);

    expect(result?.size).toBe(370 * 1024);
    expect(result!.size).toBeLessThanOrEqual(IMAGE_UPLOAD.maxBytes);
  });

  it('se nem o menor cabe no limite do servidor → null', async () => {
    const encode = vi.fn<JpegEncoder>(async () => blobOf(IMAGE_UPLOAD.maxBytes + 1));
    expect(await compressToTarget({ width: 4000, height: 3000 }, encode)).toBeNull();
  });

  it('se o navegador não consegue gerar o JPEG (toBlob devolve null) → null', async () => {
    const encode = vi.fn<JpegEncoder>(async () => null);
    expect(await compressToTarget({ width: 4000, height: 3000 }, encode)).toBeNull();
    expect(encode).toHaveBeenCalledTimes(1);
  });

  it('a meta fica abaixo do limite do servidor (folga para variações)', () => {
    expect(PHOTO.targetBytes).toBeLessThan(IMAGE_UPLOAD.maxBytes);
  });
});

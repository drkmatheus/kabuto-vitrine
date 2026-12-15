import { describe, expect, it } from 'vitest';
import { makeCatalog, makeProduct } from '@/test/fixtures';
import { findImageProblem, imagesToPublish, pruneStaged, resolveImageSrc, type StagedImages } from './stagedImages';

const SHA_A = 'a'.repeat(40);
const SHA_B = 'b'.repeat(40);
const PATH_A = '/images/catalog/img-aaaaaaaaaaaa.jpg';
const PATH_B = '/images/catalog/img-bbbbbbbbbbbb.jpg';

const staged: StagedImages = {
  [PATH_A]: { blobSha: SHA_A, dataUrl: 'data:image/jpeg;base64,AAAA' },
  [PATH_B]: { blobSha: SHA_B, dataUrl: 'data:image/jpeg;base64,BBBB' },
};

/** Catálogo cujo primeiro produto usa a foto indicada. */
function withPhoto(path: string, id = 'bruschetta-classica') {
  const catalog = makeCatalog();
  catalog.products = catalog.products.map((product) => (product.id === id ? { ...product, imagePath: path } : product));
  return catalog;
}

describe('imagesToPublish', () => {
  it('inclui só as fotos que o rascunho usa', () => {
    // PATH_B foi enviada mas nenhum produto a usa (usuário desistiu).
    expect(imagesToPublish(staged, withPhoto(PATH_A), makeCatalog())).toEqual([{ path: PATH_A, blobSha: SHA_A }]);
  });

  it('não reenvia foto que o catálogo publicado já referencia', () => {
    const base = withPhoto(PATH_A);
    expect(imagesToPublish(staged, base, base)).toEqual([]);
  });

  it('foto usada por dois produtos entra uma vez', () => {
    const working = withPhoto(PATH_A);
    working.products = working.products.map((p) => (p.id === 'petit-gateau' ? { ...p, imagePath: PATH_A } : p));
    expect(imagesToPublish(staged, working, makeCatalog())).toHaveLength(1);
  });

  it('sem fotos enviadas, não há o que incluir', () => {
    expect(imagesToPublish({}, makeCatalog(), makeCatalog())).toEqual([]);
  });

  it('descartar o produto que usava a foto tira a foto da publicação', () => {
    const working = withPhoto(PATH_A);
    working.products = working.products.filter((p) => p.id !== 'bruschetta-classica');
    expect(imagesToPublish(staged, working, makeCatalog())).toEqual([]);
  });
});

describe('resolveImageSrc', () => {
  it('usa a prévia local enquanto a foto não está no site', () => {
    expect(resolveImageSrc(staged, PATH_A)).toBe('data:image/jpeg;base64,AAAA');
  });

  it('imagens que não foram enviadas nesta sessão usam o próprio caminho', () => {
    expect(resolveImageSrc(staged, '/images/catalog/risoto.svg')).toBe('/images/catalog/risoto.svg');
  });
});

describe('pruneStaged', () => {
  it('descarta as fotos que o catálogo não usa e mantém as usadas', () => {
    expect(Object.keys(pruneStaged(staged, withPhoto(PATH_A)))).toEqual([PATH_A]);
    expect(pruneStaged(staged, makeCatalog())).toEqual({});
  });
});

describe('findImageProblem (validação na Function)', () => {
  const ref = (path: string, blobSha: string) => ({ path, blobSha });

  it('aceita fotos usadas por algum produto, sem repetição', () => {
    expect(findImageProblem(withPhoto(PATH_A), [ref(PATH_A, SHA_A)])).toBeNull();
    expect(findImageProblem(makeCatalog(), [])).toBeNull();
  });

  it('recusa foto que nenhum produto usa', () => {
    expect(findImageProblem(makeCatalog(), [ref(PATH_A, SHA_A)])).toMatch(/não é usada/);
  });

  it('recusa a mesma foto duas vezes', () => {
    expect(findImageProblem(withPhoto(PATH_A), [ref(PATH_A, SHA_A), ref(PATH_A, SHA_A)])).toMatch(/repetidas/);
  });

  it('produto novo com a foto também conta como uso', () => {
    const catalog = makeCatalog();
    catalog.products.push(makeProduct({ id: 'novo', imagePath: PATH_B, sortOrder: 9 }));
    expect(findImageProblem(catalog, [ref(PATH_B, SHA_B)])).toBeNull();
  });
});

import type { Catalog } from './catalog';
import type { ImageRef } from './publishContract';

/**
 * Fotos enviadas pelo painel durante a sessão (upload de imagem).
 *
 * O envio guarda a foto no GitHub como blob solto (sem commit, sem deploy); ela
 * só entra no repositório quando a publicação inclui o blob no mesmo commit do
 * catálogo. Estas funções decidem *o que* entra e *como exibir* até lá.
 */

/** `dataUrl` é a prévia local (a CSP libera `data:` e não libera `blob:`). */
export type StagedImage = { blobSha: string; dataUrl: string };

/** Fotos enviadas, indexadas pelo caminho que o produto passa a usar. */
export type StagedImages = Readonly<Record<string, StagedImage>>;

const referencedPaths = (catalog: Catalog): Set<string> =>
  new Set(catalog.products.map((product) => product.imagePath));

/**
 * Fotos a incluir na publicação: as que o rascunho realmente usa e que o
 * catálogo publicado ainda não referencia. Foto enviada e abandonada (produto
 * cancelado, outra foto escolhida) fica de fora e nunca chega ao repositório.
 */
export function imagesToPublish(staged: StagedImages, working: Catalog, base: Catalog): ImageRef[] {
  const inDraft = referencedPaths(working);
  const inBase = referencedPaths(base);
  return Object.entries(staged)
    .filter(([path]) => inDraft.has(path) && !inBase.has(path))
    .map(([path, image]) => ({ path, blobSha: image.blobSha }));
}

/**
 * Descarta as fotos que o catálogo não usa mais (rascunho descartado, produto
 * cancelado) para não acumular prévias na memória durante a sessão.
 */
export function pruneStaged(staged: StagedImages, catalog: Catalog): StagedImages {
  const used = referencedPaths(catalog);
  return Object.fromEntries(Object.entries(staged).filter(([path]) => used.has(path)));
}

/**
 * Endereço a exibir para uma imagem de produto. Enquanto o deploy não termina,
 * a foto recém-enviada ainda não existe no site: usa-se a prévia local.
 */
export function resolveImageSrc(staged: StagedImages, path: string): string {
  return staged[path]?.dataUrl ?? path;
}

/**
 * Confere se as fotos de uma publicação fazem sentido com o catálogo enviado.
 * Roda na Function: não deixa entrar no repositório arquivo que nenhum produto usa.
 */
export function findImageProblem(catalog: Catalog, images: readonly ImageRef[]): string | null {
  const paths = images.map((image) => image.path);
  if (new Set(paths).size !== paths.length) return 'Há fotos repetidas nesta publicação.';

  const used = referencedPaths(catalog);
  if (paths.some((path) => !used.has(path))) {
    return 'Uma das fotos enviadas não é usada por nenhum produto do catálogo.';
  }
  return null;
}

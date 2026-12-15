import { githubFile, type RecordedCall, type UpstreamResponse } from './helpers';
import type { Catalog } from '../../src/domain/catalog';

/** Valores fixos para as respostas simuladas da Git Data API. */
export const HEAD_SHA = 'd'.repeat(40);
export const BASE_TREE_SHA = 'e'.repeat(40);
export const NEW_TREE_SHA = 'f'.repeat(40);
export const NEW_COMMIT_SHA = '1'.repeat(40);
export const CATALOG_BLOB_SHA = '2'.repeat(40);
/** SHA do blob da foto; o caminho publicado é `/images/catalog/img-333333333333.jpg`. */
export const PHOTO_BLOB_SHA = '3'.repeat(40);
export const PHOTO_PATH = '/images/catalog/img-333333333333.jpg';
export const COMMIT_URL = 'https://github.com/dono/vitrine/commit/1';

export interface GitDataOverrides {
  head?: UpstreamResponse;
  contents?: UpstreamResponse;
  blob?: UpstreamResponse;
  parent?: UpstreamResponse;
  tree?: UpstreamResponse;
  commit?: UpstreamResponse;
  ref?: UpstreamResponse;
}

/**
 * Roteador do GitHub para o fluxo "catálogo + fotos em um commit". Cada etapa
 * tem uma resposta de sucesso por padrão; os testes trocam só a que interessa.
 */
export function gitDataRoute(storedCatalog: Catalog | string, overrides: GitDataOverrides = {}) {
  return ({ url, method }: RecordedCall): UpstreamResponse | undefined => {
    if (method === 'GET' && url.includes('/git/ref/heads/')) {
      return overrides.head ?? { status: 200, body: { object: { sha: HEAD_SHA } } };
    }
    if (method === 'GET' && url.includes('/contents/')) return overrides.contents ?? githubFile(storedCatalog);
    if (method === 'POST' && url.endsWith('/git/blobs')) {
      return overrides.blob ?? { status: 201, body: { sha: CATALOG_BLOB_SHA } };
    }
    if (method === 'GET' && url.includes('/git/commits/')) {
      return overrides.parent ?? { status: 200, body: { tree: { sha: BASE_TREE_SHA } } };
    }
    if (method === 'POST' && url.endsWith('/git/trees')) {
      return overrides.tree ?? { status: 201, body: { sha: NEW_TREE_SHA } };
    }
    if (method === 'POST' && url.endsWith('/git/commits')) {
      return overrides.commit ?? { status: 201, body: { sha: NEW_COMMIT_SHA, html_url: COMMIT_URL } };
    }
    if (method === 'PATCH' && url.includes('/git/refs/heads/')) {
      return overrides.ref ?? { status: 200, body: { object: { sha: NEW_COMMIT_SHA } } };
    }
    return undefined;
  };
}

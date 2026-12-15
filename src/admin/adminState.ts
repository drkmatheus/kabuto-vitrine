import { EMPTY_CATALOG, type Catalog, type Product } from '@/domain/catalog';
import { rebaseDraft } from '@/domain/catalogDraft';
import type { ApiFailureCode } from '@/lib/catalogApi';
import type { CatalogSnapshot, PublishResponse } from '@/domain/publishContract';
import { pruneStaged, type StagedImage, type StagedImages } from '@/domain/stagedImages';

/**
 * Estado do painel. `base` é o catálogo como está publicado no GitHub;
 * `working` é o rascunho em memória (T39). A publicação só limpa o rascunho
 * depois da confirmação do commit (T56).
 */

export type PublishState =
  | { kind: 'idle' }
  | { kind: 'publishing' }
  | { kind: 'failed'; code: ApiFailureCode; message: string }
  /** Commit confirmado pelo GitHub. Isso NÃO significa que a vitrine já atualizou (T58). */
  | { kind: 'saved'; committed: boolean; commitUrl: string | null; expected: Catalog };

export type AdminState = {
  phase: 'loading' | 'ready' | 'error';
  loadError: { code: ApiFailureCode; message: string } | null;
  base: Catalog;
  /** SHA do arquivo quando foi lido; é enviado como `baseVersion` ao publicar. */
  version: string;
  working: Catalog;
  publish: PublishState;
  /** Avisos que a tela deve exibir (ex.: rascunho reaplicado após conflito). */
  rebased: boolean;
  /**
   * Fotos enviadas nesta sessão, pelo caminho que os produtos usam. Servem de
   * prévia local e dizem o que incluir na publicação; ver `stagedImages.ts`.
   */
  images: StagedImages;
};

export const initialAdminState: AdminState = {
  phase: 'loading',
  loadError: null,
  base: EMPTY_CATALOG,
  version: '',
  working: EMPTY_CATALOG,
  publish: { kind: 'idle' },
  rebased: false,
  images: {},
};

export type AdminAction =
  | { type: 'load/start' }
  | { type: 'load/success'; snapshot: CatalogSnapshot }
  | { type: 'load/failure'; code: ApiFailureCode; message: string }
  | { type: 'image/staged'; path: string; image: StagedImage }
  | { type: 'product/upsert'; product: Product }
  | { type: 'product/toggle'; id: string }
  | { type: 'product/remove'; id: string }
  | { type: 'draft/discard' }
  | { type: 'publish/start' }
  | { type: 'publish/success'; response: PublishResponse; published: Catalog }
  | { type: 'publish/failure'; code: ApiFailureCode; message: string }
  | { type: 'publish/conflict'; snapshot: CatalogSnapshot; message: string }
  | { type: 'publish/dismiss' };

const upsert = (products: Product[], product: Product): Product[] =>
  products.some((p) => p.id === product.id)
    ? products.map((p) => (p.id === product.id ? product : p))
    : [...products, product];

export function adminReducer(state: AdminState, action: AdminAction): AdminState {
  switch (action.type) {
    case 'load/start':
      return { ...state, phase: 'loading', loadError: null };

    case 'load/success':
      return {
        ...initialAdminState,
        phase: 'ready',
        base: action.snapshot.catalog,
        working: action.snapshot.catalog,
        version: action.snapshot.version,
        // Foto de uma publicação recente ainda serve de prévia até o deploy terminar.
        images: pruneStaged(state.images, action.snapshot.catalog),
      };

    case 'load/failure':
      return { ...state, phase: 'error', loadError: { code: action.code, message: action.message } };

    case 'image/staged':
      return { ...state, images: { ...state.images, [action.path]: action.image } };

    case 'product/upsert':
      return {
        ...state,
        working: { ...state.working, products: upsert(state.working.products, action.product) },
        publish: state.publish.kind === 'publishing' ? state.publish : { kind: 'idle' },
        rebased: false,
      };

    case 'product/toggle':
      return {
        ...state,
        working: {
          ...state.working,
          products: state.working.products.map((p) =>
            p.id === action.id ? { ...p, published: !p.published } : p,
          ),
        },
        rebased: false,
      };

    case 'product/remove':
      return {
        ...state,
        working: { ...state.working, products: state.working.products.filter((p) => p.id !== action.id) },
        rebased: false,
      };

    case 'draft/discard':
      return { ...state, working: state.base, rebased: false, images: pruneStaged(state.images, state.base) };

    case 'publish/start':
      return { ...state, publish: { kind: 'publishing' } };

    case 'publish/success':
      // O que foi publicado vira a nova referência; o rascunho deixa de estar pendente.
      return {
        ...state,
        base: action.published,
        working: action.published,
        version: action.response.version,
        rebased: false,
        publish: {
          kind: 'saved',
          committed: action.response.committed,
          commitUrl: action.response.commitUrl,
          expected: action.published,
        },
      };

    case 'publish/failure':
      // Falha: o rascunho local é preservado (T56).
      return { ...state, publish: { kind: 'failed', code: action.code, message: action.message } };

    case 'publish/conflict':
      return {
        ...state,
        base: action.snapshot.catalog,
        version: action.snapshot.version,
        working: rebaseDraft(state.base, state.working, action.snapshot.catalog),
        rebased: true,
        publish: { kind: 'failed', code: 'conflict', message: action.message },
      };

    case 'publish/dismiss':
      return { ...state, publish: { kind: 'idle' }, rebased: false };
  }
}

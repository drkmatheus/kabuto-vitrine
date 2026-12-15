/* eslint-disable react-refresh/only-export-components -- contexto e hook moram juntos de propósito */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Product, ProductDraft } from '@/domain/catalog';
import { diffCatalog, makeProductId, type DraftDiff } from '@/domain/catalogDraft';
import type { ImageRef } from '@/domain/publishContract';
import { imagesToPublish, resolveImageSrc } from '@/domain/stagedImages';
import { useAuth } from '@/lib/auth';
import { adminFetchCatalog, adminPublishCatalog, adminUploadImage } from '@/lib/catalogApi';
import { preparePhoto } from '@/lib/imageProcessing';
import { adminReducer, initialAdminState, type AdminState } from './adminState';
import { useDeployWatch, type DeployStatus } from './useDeployWatch';

/** Resultado de escolher uma foto: o caminho a gravar no produto, ou o que deu errado. */
export type StageImageResult = { ok: true; path: string } | { ok: false; message: string };

export interface AdminCatalogValue {
  state: AdminState;
  diff: DraftDiff;
  /** Há alterações em rascunho ainda não publicadas. */
  dirty: boolean;
  deploy: DeployStatus;
  reviewOpen: boolean;
  /** Fotos novas que a próxima publicação vai incluir. */
  pendingImages: ImageRef[];
  /** Endereço para exibir a imagem de um produto (prévia local se a foto ainda não está no site). */
  imageSrc: (path: string) => string;
  actions: {
    reload: () => void;
    /** `id` nulo cria um produto novo; com `id`, edita o existente (o id nunca muda). */
    saveProduct: (id: string | null, draft: ProductDraft) => void;
    /**
     * Reduz a foto, envia ao servidor (sem commit nem deploy) e a registra como
     * prévia. Nada vai ao site até a publicação. Nunca lança.
     */
    stageImage: (file: File) => Promise<StageImageResult>;
    toggleVisibility: (id: string) => void;
    removeProduct: (id: string) => void;
    discard: () => void;
    publish: () => Promise<void>;
    dismissPublishStatus: () => void;
    openReview: () => void;
    closeReview: () => void;
  };
}

export const AdminCatalogContext = createContext<AdminCatalogValue | null>(null);

export function AdminCatalogProvider({ children }: { children: ReactNode }) {
  const { accessToken } = useAuth();
  const [state, dispatch] = useReducer(adminReducer, initialAdminState);
  const [reviewOpen, setReviewOpen] = useState(false);

  // O token é renovado pelo Supabase de tempos em tempos. Se ele fosse dependência
  // de um efeito, cada renovação recarregaria o catálogo e apagaria o rascunho.
  const tokenRef = useRef(accessToken);
  tokenRef.current = accessToken;
  const stateRef = useRef(state);
  stateRef.current = state;

  const load = useCallback(async () => {
    dispatch({ type: 'load/start' });
    const token = tokenRef.current;
    if (!token) {
      dispatch({ type: 'load/failure', code: 'unauthorized', message: 'Sua sessão expirou. Entre novamente.' });
      return;
    }
    const result = await adminFetchCatalog(token);
    if (result.ok) dispatch({ type: 'load/success', snapshot: result.data });
    else dispatch({ type: 'load/failure', code: result.code, message: result.message });
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const diff = useMemo(() => diffCatalog(state.base, state.working), [state.base, state.working]);
  const dirty = state.phase === 'ready' && diff.hasChanges;

  // T39: avisa antes de fechar a aba com alterações não publicadas.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const expected = state.publish.kind === 'saved' && state.publish.committed ? state.publish.expected : null;
  const deploy = useDeployWatch(expected);

  const publish = useCallback(async () => {
    const token = tokenRef.current;
    const current = stateRef.current;
    if (!token || current.publish.kind === 'publishing') return;

    dispatch({ type: 'publish/start' });
    setReviewOpen(false);

    const images = imagesToPublish(current.images, current.working, current.base);
    const result = await adminPublishCatalog(token, current.working, current.version, images);
    if (result.ok) {
      dispatch({ type: 'publish/success', response: result.data, published: current.working });
      return;
    }

    if (result.code === 'conflict') {
      // Alguém publicou antes: busca a versão nova e reaplica o rascunho (T51).
      const fresh = await adminFetchCatalog(token);
      if (fresh.ok) {
        dispatch({
          type: 'publish/conflict',
          snapshot: fresh.data,
          message:
            'Outra publicação foi feita enquanto você editava. Suas alterações foram reaplicadas sobre a versão mais recente: revise o resumo e publique novamente.',
        });
        return;
      }
    }
    dispatch({ type: 'publish/failure', code: result.code, message: result.message });
  }, []);

  const stageImage = useCallback(async (file: File): Promise<StageImageResult> => {
    const token = tokenRef.current;
    if (!token) return { ok: false, message: 'Sua sessão expirou. Entre novamente para enviar a foto.' };

    const prepared = await preparePhoto(file);
    if (!prepared.ok) return prepared;

    const uploaded = await adminUploadImage(token, prepared.blob);
    if (!uploaded.ok) return { ok: false, message: uploaded.message };

    const { path, blobSha } = uploaded.data;
    dispatch({ type: 'image/staged', path, image: { blobSha, dataUrl: prepared.dataUrl } });
    return { ok: true, path };
  }, []);

  const actions = useMemo<AdminCatalogValue['actions']>(
    () => ({
      reload: () => void load(),
      saveProduct: (id, draft) => {
        const existing = stateRef.current.working.products;
        const product: Product = id
          ? { ...draft, id }
          : { ...draft, id: makeProductId(draft.name, existing.map((p) => p.id)) };
        dispatch({ type: 'product/upsert', product });
      },
      stageImage,
      toggleVisibility: (id) => dispatch({ type: 'product/toggle', id }),
      removeProduct: (id) => dispatch({ type: 'product/remove', id }),
      discard: () => dispatch({ type: 'draft/discard' }),
      publish,
      dismissPublishStatus: () => dispatch({ type: 'publish/dismiss' }),
      openReview: () => setReviewOpen(true),
      closeReview: () => setReviewOpen(false),
    }),
    [load, publish, stageImage],
  );

  const pendingImages = useMemo(
    () => imagesToPublish(state.images, state.working, state.base),
    [state.images, state.working, state.base],
  );
  const imageSrc = useCallback((path: string) => resolveImageSrc(state.images, path), [state.images]);

  const value = useMemo<AdminCatalogValue>(
    () => ({ state, diff, dirty, deploy, reviewOpen, pendingImages, imageSrc, actions }),
    [state, diff, dirty, deploy, reviewOpen, pendingImages, imageSrc, actions],
  );

  return <AdminCatalogContext.Provider value={value}>{children}</AdminCatalogContext.Provider>;
}

export function useAdminCatalog(): AdminCatalogValue {
  const value = useContext(AdminCatalogContext);
  if (!value) throw new Error('useAdminCatalog precisa estar dentro de <AdminCatalogProvider>.');
  return value;
}

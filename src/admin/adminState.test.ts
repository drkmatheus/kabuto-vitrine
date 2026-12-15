import { describe, expect, it } from 'vitest';
import { diffCatalog } from '@/domain/catalogDraft';
import { makeCatalog, makeProduct } from '@/test/fixtures';
import { adminReducer, initialAdminState, type AdminAction, type AdminState } from './adminState';

const VERSION_A = 'a'.repeat(40);
const VERSION_B = 'b'.repeat(40);

const run = (state: AdminState, ...actions: AdminAction[]) => actions.reduce(adminReducer, state);
const loaded = () =>
  run(initialAdminState, { type: 'load/success', snapshot: { catalog: makeCatalog(), version: VERSION_A } });

describe('carregamento', () => {
  it('começa carregando e passa a pronto com base = rascunho', () => {
    expect(initialAdminState.phase).toBe('loading');
    const state = loaded();
    expect(state.phase).toBe('ready');
    expect(state.working).toBe(state.base);
    expect(state.version).toBe(VERSION_A);
  });

  it('falha de leitura guarda o código e a mensagem', () => {
    const state = run(initialAdminState, { type: 'load/failure', code: 'forbidden', message: 'sem permissão' });
    expect(state.phase).toBe('error');
    expect(state.loadError).toEqual({ code: 'forbidden', message: 'sem permissão' });
  });
});

describe('rascunho em memória (T39)', () => {
  it('criar, editar, ocultar e remover alteram só o rascunho', () => {
    const state = run(
      loaded(),
      { type: 'product/upsert', product: makeProduct({ id: 'novo', imagePath: '/images/catalog/n.svg' }) },
      { type: 'product/upsert', product: makeProduct({ id: 'petit-gateau', name: 'Gateau Editado', imagePath: '/images/catalog/p.svg' }) },
      { type: 'product/toggle', id: 'bruschetta-classica' },
      { type: 'product/remove', id: 'prato-oculto' },
    );

    const diff = diffCatalog(state.base, state.working);
    expect(diff.created.map((p) => p.id)).toEqual(['novo']);
    expect(diff.updated.map((p) => p.id)).toEqual(['petit-gateau']);
    expect(diff.hidden.map((p) => p.id)).toEqual(['bruschetta-classica']);
    expect(diff.removed.map((p) => p.id)).toEqual(['prato-oculto']);
    expect(state.base).toEqual(makeCatalog()); // a base não mudou
  });

  it('descartar volta ao catálogo publicado', () => {
    const state = run(loaded(), { type: 'product/toggle', id: 'petit-gateau' }, { type: 'draft/discard' });
    expect(diffCatalog(state.base, state.working).hasChanges).toBe(false);
  });
});

describe('publicação (T55/T56)', () => {
  const response = { ok: true as const, committed: true, version: VERSION_B, commitSha: 'c'.repeat(40), commitUrl: 'https://github.com/x/y/commit/c' };

  it('sucesso: o rascunho vira a nova base e a versão é atualizada', () => {
    const edited = run(loaded(), { type: 'product/toggle', id: 'petit-gateau' });
    const state = run(edited, { type: 'publish/start' }, { type: 'publish/success', response, published: edited.working });

    expect(state.base).toBe(edited.working);
    expect(diffCatalog(state.base, state.working).hasChanges).toBe(false);
    expect(state.version).toBe(VERSION_B);
    expect(state.publish).toMatchObject({ kind: 'saved', committed: true, commitUrl: response.commitUrl });
  });

  it('falha: preserva o rascunho e não altera a base', () => {
    const edited = run(loaded(), { type: 'product/toggle', id: 'petit-gateau' });
    const state = run(edited, { type: 'publish/start' }, { type: 'publish/failure', code: 'upstream_error', message: 'GitHub fora' });

    expect(state.working).toBe(edited.working);
    expect(state.base).toBe(edited.base);
    expect(state.version).toBe(VERSION_A);
    expect(state.publish).toEqual({ kind: 'failed', code: 'upstream_error', message: 'GitHub fora' });
  });

  it('conflito: adota a versão nova e reaplica o rascunho por cima', () => {
    const edited = run(loaded(), { type: 'product/toggle', id: 'petit-gateau' });
    const remote = makeCatalog();
    remote.products.find((p) => p.id === 'bruschetta-classica')!.price = 50; // outra pessoa mexeu

    const state = run(
      edited,
      { type: 'publish/start' },
      { type: 'publish/conflict', snapshot: { catalog: remote, version: VERSION_B }, message: 'conflito' },
    );

    expect(state.version).toBe(VERSION_B);
    expect(state.rebased).toBe(true);
    expect(state.publish).toMatchObject({ kind: 'failed', code: 'conflict' });
    expect(state.working.products.find((p) => p.id === 'bruschetta-classica')?.price).toBe(50);
    expect(state.working.products.find((p) => p.id === 'petit-gateau')?.published).toBe(false);
    // O resumo do que será publicado agora é só a alteração do usuário.
    expect(diffCatalog(state.base, state.working).hidden.map((p) => p.id)).toEqual(['petit-gateau']);
  });

  it('editar depois de uma falha limpa a mensagem de erro', () => {
    const state = run(
      loaded(),
      { type: 'publish/failure', code: 'validation', message: 'x' },
      { type: 'product/upsert', product: makeProduct() },
    );
    expect(state.publish.kind).toBe('idle');
  });
});

describe('fotos enviadas (upload de imagem)', () => {
  const PHOTO = '/images/catalog/img-333333333333.jpg';
  const image = { blobSha: '3'.repeat(40), dataUrl: 'data:image/jpeg;base64,AAAA' };
  const stage = (): AdminAction => ({ type: 'image/staged', path: PHOTO, image });
  const usePhoto = (): AdminAction => ({
    type: 'product/upsert',
    product: makeProduct({ id: 'petit-gateau', imagePath: PHOTO }),
  });
  const response = { ok: true as const, committed: true, version: VERSION_B, commitSha: null, commitUrl: null };

  it('guarda a foto pelo caminho, sem mexer no rascunho do catálogo', () => {
    const state = run(loaded(), stage());
    expect(state.images).toEqual({ [PHOTO]: image });
    expect(state.working).toBe(state.base);
  });

  it('enviar outra foto para o mesmo caminho (mesma imagem) não duplica', () => {
    expect(Object.keys(run(loaded(), stage(), stage()).images)).toEqual([PHOTO]);
  });

  it('descartar o rascunho descarta as fotos que ele usava', () => {
    const state = run(loaded(), stage(), usePhoto(), { type: 'draft/discard' });
    expect(state.images).toEqual({});
  });

  it('descartar mantém a foto que o catálogo publicado já usa', () => {
    const published = makeCatalog();
    published.products[0] = { ...published.products[0]!, imagePath: PHOTO };
    const state = run(
      initialAdminState,
      { type: 'load/success', snapshot: { catalog: published, version: VERSION_A } },
      stage(),
      { type: 'draft/discard' },
    );
    expect(state.images).toEqual({ [PHOTO]: image });
  });

  it('publicar com sucesso mantém a prévia: o deploy ainda não terminou e a foto não existe no site', () => {
    const edited = run(loaded(), stage(), usePhoto());
    const state = run(edited, { type: 'publish/start' }, { type: 'publish/success', response, published: edited.working });
    expect(state.images).toEqual({ [PHOTO]: image });
  });

  it('falha ao publicar preserva as fotos (o usuário pode tentar de novo sem reenviar)', () => {
    const edited = run(loaded(), stage(), usePhoto());
    const state = run(edited, { type: 'publish/start' }, { type: 'publish/failure', code: 'upstream_error', message: 'x' });
    expect(state.images).toEqual({ [PHOTO]: image });
  });

  it('conflito preserva as fotos enquanto o rascunho é reaplicado', () => {
    const edited = run(loaded(), stage(), usePhoto());
    const state = run(edited, {
      type: 'publish/conflict',
      snapshot: { catalog: makeCatalog(), version: VERSION_B },
      message: 'conflito',
    });
    expect(state.images).toEqual({ [PHOTO]: image });
    expect(state.working.products.find((p) => p.id === 'petit-gateau')?.imagePath).toBe(PHOTO);
  });

  it('recarregar o catálogo descarta as fotos que não são mais usadas', () => {
    const state = run(loaded(), stage(), {
      type: 'load/success',
      snapshot: { catalog: makeCatalog(), version: VERSION_B },
    });
    expect(state.images).toEqual({});
  });
});

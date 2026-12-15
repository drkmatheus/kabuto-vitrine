import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeCatalog } from '@/test/fixtures';
import { loadCatalog } from './catalogClient';

const stub = (impl: () => Promise<Response> | Response) => vi.stubGlobal('fetch', vi.fn(async () => impl()));

beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('loadCatalog (T11/T12)', () => {
  it('lê e valida o catálogo publicado, sem usar cache', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(makeCatalog())));
    vi.stubGlobal('fetch', fetchMock);

    const result = await loadCatalog();
    expect(result).toEqual({ ok: true, catalog: makeCatalog() });
    expect(fetchMock).toHaveBeenCalledWith('/catalog.json', expect.objectContaining({ cache: 'no-store' }));
  });

  it('aceita catálogo vazio (o estado vazio é tratado na tela)', async () => {
    stub(() => new Response('{"categories":[],"products":[]}'));
    expect(await loadCatalog()).toEqual({ ok: true, catalog: { categories: [], products: [] } });
  });

  it('falha de rede', async () => {
    stub(() => Promise.reject(new TypeError('Failed to fetch')));
    expect(await loadCatalog()).toMatchObject({ ok: false, kind: 'network' });
  });

  it('HTTP de erro', async () => {
    stub(() => new Response('x', { status: 404 }));
    expect(await loadCatalog()).toMatchObject({ ok: false, kind: 'http' });
  });

  it.each([
    ['não é JSON', 'isto não é json'],
    ['estrutura errada', '{"categories":"x"}'],
    ['produto com categoria inexistente', JSON.stringify({ categories: [], products: makeCatalog().products })],
    ['campo extra inesperado', JSON.stringify({ ...makeCatalog(), segredo: 1 })],
  ])('arquivo inválido (%s) → mensagem amigável, sem detalhe técnico', async (_label, body) => {
    stub(() => new Response(body));
    const result = await loadCatalog();
    expect(result).toMatchObject({ ok: false, kind: 'invalid' });
    if (!result.ok) expect(result.message).not.toMatch(/zod|products|categories|Categoria inexistente/i);
  });

  it('propaga o cancelamento em vez de tratar como erro de rede', async () => {
    const controller = new AbortController();
    stub(() => {
      controller.abort();
      return Promise.reject(new DOMException('abortado', 'AbortError'));
    });
    await expect(loadCatalog(controller.signal)).rejects.toThrow();
  });
});

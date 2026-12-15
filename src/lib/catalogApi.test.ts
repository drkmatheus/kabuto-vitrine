import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeCatalog } from '@/test/fixtures';
import { adminFetchCatalog, adminPublishCatalog, adminUploadImage } from './catalogApi';

const V1 = 'a'.repeat(40);
const V2 = 'b'.repeat(40);
const PHOTO_SHA = '3'.repeat(40);
const PHOTO_PATH = '/images/catalog/img-333333333333.jpg';

function stubFetch(response: Response | Error) {
  const mock = vi.fn(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  vi.stubGlobal('fetch', mock);
  return mock;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => vi.unstubAllGlobals());

describe('adminFetchCatalog', () => {
  it('envia o token no cabeçalho Authorization e devolve catálogo + versão', async () => {
    const mock = stubFetch(json({ catalog: makeCatalog(), version: V1 }));
    const result = await adminFetchCatalog('meu-token');

    expect(result).toEqual({ ok: true, data: { catalog: makeCatalog(), version: V1 } });
    const [url, init] = mock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/admin/catalog');
    expect(init.method).toBe('GET');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer meu-token');
  });

  it('resposta fora do formato esperado vira erro, não dados', async () => {
    stubFetch(json({ catalog: { categories: 'x' }, version: V1 }));
    const result = await adminFetchCatalog('t');
    expect(result).toMatchObject({ ok: false, code: 'invalid_response' });
  });

  it('falha de rede', async () => {
    stubFetch(new TypeError('Failed to fetch'));
    expect(await adminFetchCatalog('t')).toMatchObject({ ok: false, status: null, code: 'network' });
  });
});

describe('adminPublishCatalog', () => {
  it('envia catálogo e baseVersion e entende a resposta de sucesso', async () => {
    const mock = stubFetch(json({ ok: true, committed: true, version: V2, commitSha: 'c'.repeat(40), commitUrl: 'https://github.com/x/y/commit/c' }));
    const result = await adminPublishCatalog('t', makeCatalog(), V1);

    expect(result).toMatchObject({ ok: true, data: { committed: true, version: V2 } });
    const [, init] = mock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({ catalog: makeCatalog(), baseVersion: V1 });
  });

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [409, 'conflict'],
    [413, 'payload_too_large'],
    [422, 'validation'],
    [429, 'rate_limited'],
    [502, 'upstream_error'],
  ])('HTTP %i → código %s, com a mensagem do servidor', async (status, code) => {
    stubFetch(json({ error: code, message: `mensagem ${code}` }, status));
    expect(await adminPublishCatalog('t', makeCatalog(), V1)).toEqual({
      ok: false,
      status,
      code,
      message: `mensagem ${code}`,
    });
  });

  it('erro sem corpo JSON usa o código do status e uma mensagem padrão', async () => {
    stubFetch(new Response('Bad Gateway', { status: 502 }));
    const result = await adminPublishCatalog('t', makeCatalog(), V1);
    expect(result).toMatchObject({ ok: false, code: 'upstream_error' });
    if (!result.ok) expect(result.message).toContain('502');
  });

  it('401 sem corpo ainda orienta a entrar novamente', async () => {
    stubFetch(new Response(null, { status: 401 }));
    const result = await adminPublishCatalog('t', makeCatalog(), V1);
    expect(result).toMatchObject({ ok: false, code: 'unauthorized' });
    if (!result.ok) expect(result.message).toMatch(/Entre novamente/);
  });

  it('sucesso com corpo inesperado não é tratado como publicado', async () => {
    stubFetch(json({ ok: true }));
    expect(await adminPublishCatalog('t', makeCatalog(), V1)).toMatchObject({ ok: false, code: 'invalid_response' });
  });

  it('inclui as fotos novas no corpo; sem fotos, o campo "images" não existe', async () => {
    const mock = stubFetch(json({ ok: true, committed: true, version: V2, commitSha: null, commitUrl: null }));
    const image = { path: PHOTO_PATH, blobSha: PHOTO_SHA };

    await adminPublishCatalog('t', makeCatalog(), V1, [image]);
    await adminPublishCatalog('t', makeCatalog(), V1, []);
    await adminPublishCatalog('t', makeCatalog(), V1);

    const calls = mock.mock.calls as unknown as [string, RequestInit][];
    const bodies = calls.map(([, init]) => JSON.parse(init.body as string));
    expect(bodies[0]).toEqual({ catalog: makeCatalog(), baseVersion: V1, images: [image] });
    expect(bodies[1]).not.toHaveProperty('images');
    expect(bodies[2]).not.toHaveProperty('images');
  });
});

describe('adminUploadImage', () => {
  const photo = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])], { type: 'image/jpeg' });
  const uploaded = { ok: true, path: PHOTO_PATH, blobSha: PHOTO_SHA, bytes: 7 };

  it('envia o JPEG cru para /api/admin/images, com o token, e devolve caminho e blob', async () => {
    const mock = stubFetch(json(uploaded));
    const result = await adminUploadImage('meu-token', photo);

    expect(result).toEqual({ ok: true, data: uploaded });
    const [url, init] = mock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/admin/images');
    expect(init.method).toBe('POST');
    expect(init.body).toBe(photo);
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer meu-token');
    expect(headers['Content-Type']).toBe('image/jpeg');
  });

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [413, 'payload_too_large'],
    [415, 'validation'],
    [422, 'validation'],
    [429, 'rate_limited'],
    [502, 'upstream_error'],
  ])('HTTP %i → código %s, com a mensagem do servidor', async (status, code) => {
    stubFetch(json({ error: code, message: `mensagem ${code}` }, status));
    expect(await adminUploadImage('t', photo)).toEqual({ ok: false, status, code, message: `mensagem ${code}` });
  });

  it('413 sem corpo ainda explica que a foto é grande demais', async () => {
    stubFetch(new Response(null, { status: 413 }));
    const result = await adminUploadImage('t', photo);
    expect(result).toMatchObject({ ok: false, code: 'payload_too_large' });
    if (!result.ok) expect(result.message).toMatch(/grande demais/);
  });

  it('caminho que não corresponde ao SHA do blob é resposta inválida, não foto enviada', async () => {
    stubFetch(json({ ...uploaded, path: '/images/catalog/img-999999999999.jpg' }));
    expect(await adminUploadImage('t', photo)).toMatchObject({ ok: false, code: 'invalid_response' });
  });

  it('caminho fora do padrão de upload é resposta inválida', async () => {
    stubFetch(json({ ...uploaded, path: '/../../etc/passwd' }));
    expect(await adminUploadImage('t', photo)).toMatchObject({ ok: false, code: 'invalid_response' });
  });

  it('falha de rede', async () => {
    stubFetch(new TypeError('Failed to fetch'));
    expect(await adminUploadImage('t', photo)).toMatchObject({ ok: false, status: null, code: 'network' });
  });
});

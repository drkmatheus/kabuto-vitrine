import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_BODY_BYTES, onRequestGet, onRequestPost, serializeCatalog } from '../../functions/api/admin/catalog';
import { base64ToUtf8 } from '../../functions/_shared/encoding';
import { CatalogSchema, type Catalog } from '../../src/domain/catalog';
import { makeCatalog, makeProduct } from '../../src/test/fixtures';
import { NEW_FILE_SHA, STORED_SHA, githubFile, makeEnv, request, stubUpstream } from './helpers';

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const env = makeEnv();
const get = () => onRequestGet({ request: request('GET'), env });
const publish = (body: unknown, extra: Parameters<typeof request>[1] = {}) =>
  onRequestPost({ request: request('POST', { body, ...extra }), env });

function editedCatalog(): Catalog {
  const catalog = makeCatalog();
  catalog.products.push(
    makeProduct({
      id: 'caipirinha-de-maracuja',
      name: 'Caipirinha de Maracujá 🍹',
      description: 'Açaí, maracujá e hortelã — refrescante.',
      imagePath: '/images/catalog/caipirinha.svg',
      sortOrder: 9,
    }),
  );
  return catalog;
}

describe('GET — leitura do GitHub (T49)', () => {
  it('devolve o catálogo e a versão (SHA) lidos do repositório configurado', async () => {
    const stored = makeCatalog();
    const upstream = stubUpstream({ githubGet: githubFile(stored) });

    const res = await get();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ catalog: stored, version: STORED_SHA });

    const [call] = upstream.githubCalls();
    expect(call?.url).toBe('https://api.github.com/repos/dono/vitrine/contents/public/catalog.json?ref=main');
  });

  it.each([
    ['arquivo ausente (404)', { status: 404 }, 404, 'not_found'],
    ['token sem permissão (401)', { status: 401 }, 502, 'upstream_error'],
    ['token sem permissão (403)', { status: 403 }, 502, 'upstream_error'],
    ['limite de requisições do GitHub', { status: 403, headers: { 'x-ratelimit-remaining': '0' } }, 429, 'rate_limited'],
    ['limite de requisições (429)', { status: 429 }, 429, 'rate_limited'],
    ['indisponibilidade (503)', { status: 503 }, 502, 'upstream_error'],
    ['falha de rede', 'network-error' as const, 502, 'upstream_error'],
    ['resposta inesperada (diretório)', { status: 200, body: [{ name: 'x' }] }, 502, 'upstream_error'],
    ['JSON armazenado com formato inválido', githubFile('{"categories":"x"}'), 502, 'upstream_error'],
    ['arquivo armazenado que não é JSON', githubFile('isto não é json'), 502, 'upstream_error'],
  ])('%s → %i/%s (T64)', async (_label, githubGet, status, code) => {
    stubUpstream({ githubGet });
    const res = await get();
    expect(res.status).toBe(status);
    expect((await res.json()).error).toBe(code);
  });
});

describe('POST — publicação (T48/T50)', () => {
  it('grava o catálogo validado, no destino fixo do servidor, com o SHA base', async () => {
    const stored = makeCatalog();
    const upstream = stubUpstream({ githubGet: githubFile(stored) });
    const next = editedCatalog();

    const res = await publish({ catalog: next, baseVersion: STORED_SHA });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      committed: true,
      version: NEW_FILE_SHA,
      commitSha: 'c'.repeat(40),
      commitUrl: 'https://github.com/dono/vitrine/commit/c',
    });

    const [write] = upstream.githubWrites();
    expect(write?.url).toBe('https://api.github.com/repos/dono/vitrine/contents/public/catalog.json');
    const sent = JSON.parse(write!.body!);
    expect(sent.sha).toBe(STORED_SHA);
    expect(sent.branch).toBe('main');
    expect(sent.message).toBe('Atualiza catálogo da vitrine: 1 adicionado');
    expect(base64ToUtf8(sent.content)).toBe(serializeCatalog(next));
    expect(Object.keys(sent).sort()).toEqual(['branch', 'content', 'message', 'sha']);
  });

  it('o arquivo gravado é JSON indentado, válido e preserva acentos e emoji (UTF-8)', async () => {
    const upstream = stubUpstream({ githubGet: githubFile(makeCatalog()) });
    await publish({ catalog: editedCatalog(), baseVersion: STORED_SHA });

    const text = base64ToUtf8(JSON.parse(upstream.githubWrites()[0]!.body!).content);
    expect(text.endsWith('\n')).toBe(true);
    expect(text).toContain('\n  "products": [');
    expect(text).toContain('Caipirinha de Maracujá 🍹');
    expect(CatalogSchema.safeParse(JSON.parse(text)).success).toBe(true);
  });

  it('resume ocultar/remover na mensagem do commit', async () => {
    const upstream = stubUpstream({ githubGet: githubFile(makeCatalog()) });
    const next = makeCatalog();
    next.products[0]!.published = false;
    next.products = next.products.filter((p) => p.id !== 'petit-gateau');

    await publish({ catalog: next, baseVersion: STORED_SHA });
    const { message } = JSON.parse(upstream.githubWrites()[0]!.body!);
    expect(message).toBe('Atualiza catálogo da vitrine: 1 ocultado, 1 removido');
  });

  it('catálogo idêntico ao publicado → não cria commit', async () => {
    const upstream = stubUpstream({ githubGet: githubFile(makeCatalog()) });
    const res = await publish({ catalog: makeCatalog(), baseVersion: STORED_SHA });

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ committed: false, version: STORED_SHA });
    expect(upstream.githubWrites()).toHaveLength(0);
  });

  it('permite reparar um arquivo armazenado inválido', async () => {
    const upstream = stubUpstream({ githubGet: githubFile('{ quebrado') });
    const res = await publish({ catalog: makeCatalog(), baseVersion: STORED_SHA });

    expect(res.status).toBe(200);
    expect(JSON.parse(upstream.githubWrites()[0]!.body!).message).toContain('catálogo reescrito');
  });
});

describe('POST — payload manipulado (T48/T63)', () => {
  const valid = () => ({ catalog: makeCatalog(), baseVersion: STORED_SHA });

  it.each([
    ['campos de destino enviados pelo cliente', { ...valid(), path: 'outro.json', branch: 'evil', repo: 'x/y' }],
    ['sem baseVersion', { catalog: makeCatalog() }],
    ['baseVersion malformada', { ...valid(), baseVersion: 'abc' }],
    ['baseVersion com injeção', { ...valid(), baseVersion: `${STORED_SHA}"; DROP` }],
    ['catálogo no lugar errado (formato antigo)', makeCatalog()],
    ['propriedade extra no produto', { ...valid(), catalog: { ...makeCatalog(), products: [{ ...makeProduct(), isAdmin: true }] } }],
    ['imagem apontando para fora do diretório', { ...valid(), catalog: { ...makeCatalog(), products: [makeProduct({ imagePath: '/../../etc/passwd' })] } }],
    ['imagem com URL externa', { ...valid(), catalog: { ...makeCatalog(), products: [makeProduct({ imagePath: 'https://evil.example/x.png' })] } }],
    ['categoria inexistente', { ...valid(), catalog: { ...makeCatalog(), products: [makeProduct({ categoryId: 'fantasma' })] } }],
    ['preço negativo', { ...valid(), catalog: { ...makeCatalog(), products: [makeProduct({ price: -5 })] } }],
    ['ids duplicados', { ...valid(), catalog: { ...makeCatalog(), products: [makeProduct(), makeProduct()] } }],
    ['mais de 500 produtos', { ...valid(), catalog: { ...makeCatalog(), products: Array.from({ length: 501 }, (_, i) => makeProduct({ id: `p-${i}` })) } }],
    ['tipos errados', { ...valid(), catalog: { categories: 'x', products: null } }],
    ['null', null],
    ['array', []],
  ])('%s → 422 e nada é gravado', async (_label, body) => {
    const upstream = stubUpstream({ githubGet: githubFile(makeCatalog()) });
    const res = await publish(body);

    expect(res.status).toBe(422);
    expect((await res.json()).error).toBe('validation');
    expect(upstream.githubWrites()).toHaveLength(0);
    expect(upstream.githubCalls()).toHaveLength(0); // nem sequer consulta o GitHub
  });

  it('JSON malformado → 400', async () => {
    const upstream = stubUpstream();
    const res = await onRequestPost({ request: request('POST', { rawBody: '{"catalog":' }), env });
    expect(res.status).toBe(400);
    expect(upstream.githubCalls()).toHaveLength(0);
  });

  it('Content-Type diferente de JSON → 415', async () => {
    stubUpstream();
    const res = await onRequestPost({
      request: request('POST', { rawBody: JSON.stringify(valid()), headers: { 'Content-Type': 'text/plain' } }),
      env,
    });
    expect(res.status).toBe(415);
  });

  it('corpo acima do limite → 413, medido em bytes e sem ler tudo', async () => {
    const upstream = stubUpstream();
    // "ã" ocupa 2 bytes em UTF-8: 300k caracteres = 600 KB, acima de 512 KB.
    const oversized = JSON.stringify({ lixo: 'ã'.repeat(300_000) });
    expect(oversized.length).toBeLessThan(MAX_BODY_BYTES);

    const res = await onRequestPost({ request: request('POST', { rawBody: oversized }), env });
    expect(res.status).toBe(413);
    expect((await res.json()).error).toBe('payload_too_large');
    expect(upstream.githubCalls()).toHaveLength(0);
  });

  it('Content-Length declarado acima do limite → 413 sem ler o corpo', async () => {
    stubUpstream();
    const res = await onRequestPost({
      request: request('POST', { body: valid(), headers: { 'Content-Length': String(MAX_BODY_BYTES + 1) } }),
      env,
    });
    expect(res.status).toBe(413);
  });
});

describe('POST — conflitos e falhas do GitHub (T51/T64)', () => {
  const body = () => ({ catalog: editedCatalog(), baseVersion: STORED_SHA });

  it('arquivo alterado depois que o painel carregou (SHA diferente) → 409 sem gravar', async () => {
    const upstream = stubUpstream({ githubGet: githubFile(makeCatalog(), 'f'.repeat(40)) });
    const res = await publish(body());

    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe('conflict');
    expect(upstream.githubWrites()).toHaveLength(0);
  });

  it('corrida entre a leitura e a gravação (GitHub responde 409) → 409', async () => {
    stubUpstream({ githubGet: githubFile(makeCatalog()), githubPut: { status: 409 } });
    const res = await publish(body());
    expect(res.status).toBe(409);
  });

  it.each([
    ['token sem permissão de escrita (403)', { status: 403 }, 502],
    ['token revogado (401)', { status: 401 }, 502],
    ['arquivo/branch ausente (404)', { status: 404 }, 404],
    ['rejeição do GitHub (422)', { status: 422 }, 502],
    ['limite de requisições', { status: 429 }, 429],
    ['indisponibilidade (500)', { status: 500 }, 502],
    ['indisponibilidade (503)', { status: 503 }, 502],
    ['falha de rede', 'network-error' as const, 502],
    ['resposta sem o SHA do arquivo', { status: 200, body: {} }, 502],
  ])('na gravação: %s → %i', async (_label, githubPut, status) => {
    stubUpstream({ githubGet: githubFile(makeCatalog()), githubPut });
    const res = await publish(body());
    expect(res.status).toBe(status);
  });

  it('falha ao ler o arquivo antes de gravar → não tenta gravar', async () => {
    const upstream = stubUpstream({ githubGet: { status: 500 } });
    const res = await publish(body());
    expect(res.status).toBe(502);
    expect(upstream.githubWrites()).toHaveLength(0);
  });

  it('erros do GitHub não vazam o corpo da resposta ao navegador', async () => {
    stubUpstream({
      githubGet: githubFile(makeCatalog()),
      githubPut: { status: 403, body: { message: 'Resource not accessible by personal access token', documentation_url: 'https://x' } },
    });
    const res = await publish(body());
    const text = await res.text();
    expect(text).not.toContain('Resource not accessible');
    expect(text).not.toContain('documentation_url');
  });
});

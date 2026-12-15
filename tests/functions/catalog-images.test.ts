import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onRequestPost, serializeCatalog } from '../../functions/api/admin/catalog';
import { base64ToUtf8 } from '../../functions/_shared/encoding';
import type { Catalog } from '../../src/domain/catalog';
import { IMAGE_UPLOAD, imagePathForBlob } from '../../src/domain/publishContract';
import { makeCatalog, makeProduct } from '../../src/test/fixtures';
import {
  BASE_TREE_SHA,
  CATALOG_BLOB_SHA,
  COMMIT_URL,
  HEAD_SHA,
  NEW_COMMIT_SHA,
  NEW_TREE_SHA,
  PHOTO_BLOB_SHA,
  PHOTO_PATH,
  gitDataRoute,
  type GitDataOverrides,
} from './gitData';
import {
  GITHUB_TOKEN,
  STORED_SHA,
  githubFile,
  makeEnv,
  request,
  stubUpstream,
  type RecordedCall,
} from './helpers';

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const env = makeEnv();
const REPO = 'https://api.github.com/repos/dono/vitrine';
const PHOTO_REPO_PATH = `public${PHOTO_PATH}`;
const photo = { path: PHOTO_PATH, blobSha: PHOTO_BLOB_SHA };

function catalogWithPhoto(): Catalog {
  const catalog = makeCatalog();
  catalog.products.push(
    makeProduct({ id: 'prato-novo', name: 'Prato Novo', imagePath: PHOTO_PATH, sortOrder: 9 }),
  );
  return catalog;
}

const publish = (body: unknown) => onRequestPost({ request: request('POST', { body }), env });
const withPhoto = (extra: Record<string, unknown> = {}) => ({
  catalog: catalogWithPhoto(),
  baseVersion: STORED_SHA,
  images: [photo],
  ...extra,
});

function stubGit(overrides: GitDataOverrides = {}, stored: Catalog = makeCatalog()) {
  return stubUpstream({ githubRoute: gitDataRoute(stored, overrides) });
}

/** "POST /git/trees", "GET /contents/...": método + caminho depois do repositório. */
const step = (call: RecordedCall) => `${call.method} ${call.url.replace(REPO, '').split('?')[0]}`;

describe('POST com fotos — um commit com catálogo e imagens', () => {
  it('lê a branch, confere a versão NESSE commit e grava tudo em um único commit', async () => {
    const upstream = stubGit();
    const next = catalogWithPhoto();

    const res = await publish(withPhoto());

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      committed: true,
      version: CATALOG_BLOB_SHA,
      commitSha: NEW_COMMIT_SHA,
      commitUrl: COMMIT_URL,
    });

    expect(upstream.githubCalls().map(step)).toEqual([
      'GET /git/ref/heads/main',
      'GET /contents/public/catalog.json',
      'POST /git/blobs',
      `GET /git/commits/${HEAD_SHA}`,
      'POST /git/trees',
      'POST /git/commits',
      'PATCH /git/refs/heads/main',
    ]);

    const calls = upstream.githubCalls();
    // O catálogo é lido no commit da ponta, não "na branch" (fecha a janela de corrida).
    expect(calls[1]?.url).toBe(`${REPO}/contents/public/catalog.json?ref=${HEAD_SHA}`);

    const blob = JSON.parse(calls[2]!.body!);
    expect(blob.encoding).toBe('base64');
    expect(base64ToUtf8(blob.content)).toBe(serializeCatalog(next));

    expect(JSON.parse(calls[4]!.body!)).toEqual({
      base_tree: BASE_TREE_SHA,
      tree: [
        { path: 'public/catalog.json', mode: '100644', type: 'blob', sha: CATALOG_BLOB_SHA },
        { path: PHOTO_REPO_PATH, mode: '100644', type: 'blob', sha: PHOTO_BLOB_SHA },
      ],
    });
    expect(JSON.parse(calls[5]!.body!)).toEqual({
      message: 'Atualiza catálogo da vitrine: 1 adicionado, 1 foto nova',
      tree: NEW_TREE_SHA,
      parents: [HEAD_SHA],
    });
    // Sem force: se a branch andou, o GitHub recusa em vez de sobrescrever.
    expect(JSON.parse(calls[6]!.body!)).toEqual({ sha: NEW_COMMIT_SHA, force: false });
  });

  it('não usa a Contents API para gravar (nenhum PUT)', async () => {
    const upstream = stubGit();
    await publish(withPhoto());
    expect(upstream.githubWrites()).toHaveLength(0);
  });

  it('várias fotos entram no mesmo commit e a mensagem as conta', async () => {
    const second = { blobSha: '4'.repeat(40), path: imagePathForBlob('4'.repeat(40)) };
    const catalog = catalogWithPhoto();
    catalog.products.push(makeProduct({ id: 'outro-prato', name: 'Outro Prato', imagePath: second.path, sortOrder: 10 }));
    const upstream = stubGit();

    const res = await publish({ catalog, baseVersion: STORED_SHA, images: [photo, second] });

    expect(res.status).toBe(200);
    const calls = upstream.githubCalls();
    const tree = JSON.parse(calls.find((c) => step(c) === 'POST /git/trees')!.body!).tree;
    expect(tree.map((entry: { path: string }) => entry.path)).toEqual([
      'public/catalog.json',
      PHOTO_REPO_PATH,
      `public${second.path}`,
    ]);
    const commit = JSON.parse(calls.find((c) => step(c) === 'POST /git/commits')!.body!);
    expect(commit.message).toBe('Atualiza catálogo da vitrine: 2 adicionados, 2 fotos novas');
  });

  it('trocar só a foto de um prato existente é um commit com a foto e "1 alterado"', async () => {
    const catalog = makeCatalog();
    catalog.products[0] = { ...catalog.products[0]!, imagePath: PHOTO_PATH };
    const upstream = stubGit();

    const res = await publish({ catalog, baseVersion: STORED_SHA, images: [photo] });

    expect(res.status).toBe(200);
    const commit = JSON.parse(upstream.githubCalls().find((c) => step(c) === 'POST /git/commits')!.body!);
    expect(commit.message).toBe('Atualiza catálogo da vitrine: 1 alterado, 1 foto nova');
  });

  it('arquivo armazenado inválido pode ser reparado junto com a foto', async () => {
    const upstream = stubUpstream({
      githubRoute: gitDataRoute('{ quebrado'),
    });
    const res = await publish(withPhoto());
    expect(res.status).toBe(200);
    const commit = JSON.parse(upstream.githubCalls().find((c) => step(c) === 'POST /git/commits')!.body!);
    expect(commit.message).toBe('Atualiza catálogo da vitrine: catálogo reescrito, 1 foto nova');
  });

  it.each([
    ['sem o campo images', {}],
    ['com images vazio', { images: [] }],
  ])('publicação sem fotos (%s) segue pela Contents API, com um PUT e sem tocar na Git Data API', async (_label, extra) => {
    const upstream = stubUpstream({ githubGet: githubFile(makeCatalog()) });
    const next = makeCatalog();
    next.products[0]!.published = false;

    const res = await publish({ catalog: next, baseVersion: STORED_SHA, ...extra });

    expect(res.status).toBe(200);
    expect(upstream.githubWrites()).toHaveLength(1);
    expect(upstream.githubCalls().some((call) => call.url.includes('/git/'))).toBe(false);
  });
});

describe('POST com fotos — conflitos (T51)', () => {
  it('catálogo mudou desde que o painel carregou (SHA diferente) → 409 sem criar blob, commit nem tocar na branch', async () => {
    // No commit da ponta da branch o arquivo já tem outro SHA: alguém publicou antes.
    const upstream = stubGit({ contents: githubFile(makeCatalog(), 'f'.repeat(40)) });

    const res = await publish(withPhoto());

    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe('conflict');
    expect(upstream.githubCalls().map(step)).toEqual(['GET /git/ref/heads/main', 'GET /contents/public/catalog.json']);
  });

  it('a branch avançou durante a publicação (GitHub recusa o não-fast-forward, 422) → 409', async () => {
    stubGit({ ref: { status: 422, body: { message: 'Update is not a fast forward' } } });
    const res = await publish(withPhoto());
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe('conflict');
  });

  it('a branch avançou durante a publicação (GitHub responde 409) → 409', async () => {
    stubGit({ ref: { status: 409 } });
    expect((await publish(withPhoto())).status).toBe(409);
  });
});

describe('POST com fotos — falhas do GitHub em cada etapa (T64)', () => {
  it.each([
    ['ler a branch: inexistente (404)', { head: { status: 404 } }, 404],
    ['ler a branch: token sem permissão (403)', { head: { status: 403 } }, 502],
    ['ler a branch: indisponível', { head: { status: 503 } }, 502],
    ['ler a branch: falha de rede', { head: 'network-error' as const }, 502],
    ['ler a branch: resposta sem SHA', { head: { status: 200, body: { object: {} } } }, 502],
    ['ler o catálogo: arquivo ausente', { contents: { status: 404 } }, 404],
    ['criar o blob do catálogo: sem permissão', { blob: { status: 403 } }, 502],
    ['criar o blob do catálogo: limite de requisições', { blob: { status: 429 } }, 429],
    ['ler o commit: indisponível', { parent: { status: 500 } }, 502],
    ['ler o commit: resposta sem árvore', { parent: { status: 200, body: {} } }, 502],
    ['criar a árvore: blob de foto inexistente (422)', { tree: { status: 422 } }, 502],
    ['criar a árvore: resposta sem SHA', { tree: { status: 201, body: {} } }, 502],
    ['criar o commit: indisponível', { commit: { status: 503 } }, 502],
    ['criar o commit: resposta sem SHA', { commit: { status: 201, body: {} } }, 502],
    ['mover a branch: sem permissão', { ref: { status: 403 } }, 502],
    ['mover a branch: falha de rede', { ref: 'network-error' as const }, 502],
  ] satisfies [string, GitDataOverrides, number][])('%s → %i', async (_label, overrides, status) => {
    stubGit(overrides);
    expect((await publish(withPhoto())).status).toBe(status);
  });

  it('se uma etapa falha, as seguintes não são executadas (a branch nunca é movida)', async () => {
    const upstream = stubGit({ tree: { status: 500 } });
    await publish(withPhoto());
    expect(upstream.githubCalls().map(step)).not.toContain('PATCH /git/refs/heads/main');
  });

  it('erros do GitHub não vazam o corpo da resposta ao navegador', async () => {
    stubGit({ ref: { status: 403, body: { message: 'Resource not accessible by personal access token', documentation_url: 'https://x' } } });
    const text = await (await publish(withPhoto())).text();
    expect(text).not.toContain('Resource not accessible');
    expect(text).not.toContain('documentation_url');
  });
});

describe('POST com fotos — payload manipulado (T48/T63)', () => {
  it.each([
    ['foto que nenhum produto usa', withPhoto({ catalog: makeCatalog() })],
    ['a mesma foto duas vezes', withPhoto({ images: [photo, photo] })],
    ['caminho que não corresponde ao SHA', withPhoto({ images: [{ path: '/images/catalog/img-999999999999.jpg', blobSha: PHOTO_BLOB_SHA }] })],
    ['caminho fora da pasta de imagens', withPhoto({ images: [{ path: '/../../etc/passwd.jpg', blobSha: PHOTO_BLOB_SHA }] })],
    ['caminho com subpasta', withPhoto({ images: [{ path: '/images/catalog/x/img-333333333333.jpg', blobSha: PHOTO_BLOB_SHA }] })],
    ['extensão diferente de .jpg', withPhoto({ images: [{ path: '/images/catalog/img-333333333333.svg', blobSha: PHOTO_BLOB_SHA }] })],
    ['SHA malformado', withPhoto({ images: [{ path: PHOTO_PATH, blobSha: 'nao-e-sha' }] })],
    ['campo extra na foto', withPhoto({ images: [{ ...photo, mode: '120000' }] })],
    ['images que não é lista', withPhoto({ images: PHOTO_PATH })],
    ['mais fotos que o limite', withPhoto({ images: Array.from({ length: IMAGE_UPLOAD.maxPerPublish + 1 }, () => photo) })],
  ])('%s → 422, sem tocar no GitHub', async (_label, body) => {
    const upstream = stubGit();
    const res = await publish(body);
    expect(res.status).toBe(422);
    expect((await res.json()).error).toBe('validation');
    expect(upstream.githubCalls()).toHaveLength(0);
  });

  it('destino do commit é fixo: o cliente não escolhe repositório, branch nem caminho', async () => {
    const upstream = stubGit();
    const res = await publish(withPhoto({ path: 'outro.json', branch: 'evil', repo: 'x/y' }));
    expect(res.status).toBe(422);
    expect(upstream.githubCalls()).toHaveLength(0);
  });
});

describe('segredos (T53/T65)', () => {
  it('o token do GitHub não aparece em respostas nem em logs, mesmo nos erros', async () => {
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    const bodies: string[] = [];

    for (const overrides of [
      {},
      { ref: { status: 401, body: { message: `Bad credentials ${GITHUB_TOKEN}` } } },
      { tree: { status: 500 } },
      { head: 'network-error' as const },
    ] satisfies GitDataOverrides[]) {
      stubGit(overrides);
      const res = await publish(withPhoto());
      bodies.push(await res.text(), JSON.stringify([...res.headers.entries()]));
    }

    for (const text of bodies) expect(text).not.toContain(GITHUB_TOKEN);
    expect(JSON.stringify(errorLog.mock.calls)).not.toContain(GITHUB_TOKEN);
  });
});

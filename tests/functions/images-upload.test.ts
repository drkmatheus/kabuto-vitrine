import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onRequest, onRequestPost } from '../../functions/api/admin/images';
import { bytesToBase64 } from '../../functions/_shared/encoding';
import { IMAGE_UPLOAD } from '../../src/domain/publishContract';
import { PHOTO_BLOB_SHA, PHOTO_PATH } from './gitData';
import {
  GITHUB_TOKEN,
  OTHER_TOKEN,
  SITE_ORIGIN,
  fakeJpeg,
  imageRequest,
  makeEnv,
  stubUpstream,
  type UpstreamResponse,
} from './helpers';

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const env = makeEnv();
const upload = (req: Request, e = env) => onRequestPost({ request: req, env: e });

/** GitHub aceita o blob e devolve o SHA da foto. */
const blobCreated = (response: UpstreamResponse = { status: 201, body: { sha: PHOTO_BLOB_SHA } }) => ({
  githubRoute: ({ url, method }: { url: string; method: string }) =>
    method === 'POST' && url.endsWith('/git/blobs') ? response : undefined,
});

describe('POST /api/admin/images — upload da foto', () => {
  it('guarda a foto como blob no repositório fixo e devolve o caminho derivado do conteúdo', async () => {
    const upstream = stubUpstream(blobCreated());
    const photo = fakeJpeg(3000);

    const res = await upload(imageRequest('POST', { body: photo }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, path: PHOTO_PATH, blobSha: PHOTO_BLOB_SHA, bytes: 3000 });

    const [call, ...rest] = upstream.githubCalls();
    expect(rest).toHaveLength(0); // um blob e mais nada: sem commit, sem branch, sem deploy
    expect(call?.method).toBe('POST');
    expect(call?.url).toBe('https://api.github.com/repos/dono/vitrine/git/blobs');
    expect(JSON.parse(call!.body!)).toEqual({ content: bytesToBase64(photo), encoding: 'base64' });
  });

  it('o nome do arquivo vem do SHA do blob, nunca do cliente', async () => {
    stubUpstream(blobCreated({ status: 201, body: { sha: 'ab12cd34ef56'.padEnd(40, '0') } }));
    const res = await upload(imageRequest('POST', { headers: { 'X-File-Name': '../../etc/passwd.jpg' } }));
    expect((await res.json()).path).toBe('/images/catalog/img-ab12cd34ef56.jpg');
  });

  it('aceita parâmetros no Content-Type (image/jpeg; charset)', async () => {
    stubUpstream(blobCreated());
    expect((await upload(imageRequest('POST', { contentType: 'Image/JPEG; foo=bar' }))).status).toBe(200);
  });
});

describe('autenticação e autorização (T62/T63)', () => {
  it('sem token → 401 e nenhuma chamada externa', async () => {
    const upstream = stubUpstream(blobCreated());
    const res = await upload(imageRequest('POST', { token: null }));
    expect(res.status).toBe(401);
    expect(upstream.calls).toHaveLength(0);
  });

  it('token inválido → 401 e o GitHub não é acionado', async () => {
    const upstream = stubUpstream(blobCreated());
    const res = await upload(imageRequest('POST', { token: 'token-expirado' }));
    expect(res.status).toBe(401);
    expect(upstream.githubCalls()).toHaveLength(0);
  });

  it('usuário autenticado fora da lista de administradores → 403', async () => {
    const upstream = stubUpstream(blobCreated());
    const res = await upload(imageRequest('POST', { token: OTHER_TOKEN }));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe('forbidden');
    expect(upstream.githubCalls()).toHaveLength(0);
  });

  it('origem desconhecida → 403 antes de qualquer chamada', async () => {
    const upstream = stubUpstream(blobCreated());
    const res = await upload(imageRequest('POST', { origin: 'https://site-malicioso.example' }));
    expect(res.status).toBe(403);
    expect(upstream.calls).toHaveLength(0);
  });

  it('aceita a própria origem do site', async () => {
    stubUpstream(blobCreated());
    expect((await upload(imageRequest('POST', { origin: SITE_ORIGIN }))).status).toBe(200);
  });

  it('API não configurada → 500, sem revelar nomes de variáveis', async () => {
    stubUpstream();
    const res = await upload(imageRequest('POST'), makeEnv({ GITHUB_TOKEN: '' }));
    expect(res.status).toBe(500);
    expect(await res.text()).not.toMatch(/GITHUB_TOKEN|SUPABASE|ADMIN_USER_IDS/);
  });

  it.each(['GET', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'])('%s → 405 com Allow: POST', async (method) => {
    const upstream = stubUpstream();
    const res = await onRequest({ request: imageRequest(method), env });
    expect(res.status).toBe(405);
    expect(res.headers.get('allow')).toBe('POST');
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
    expect(upstream.calls).toHaveLength(0);
  });
});

describe('conteúdo enviado (T48/T63)', () => {
  it.each(['image/png', 'image/svg+xml', 'text/plain', 'application/json', 'application/octet-stream'])(
    'Content-Type %s → 415, nada é gravado',
    async (contentType) => {
      const upstream = stubUpstream(blobCreated());
      const res = await upload(imageRequest('POST', { contentType }));
      expect(res.status).toBe(415);
      expect(upstream.githubCalls()).toHaveLength(0);
    },
  );

  it('sem Content-Type → 415', async () => {
    stubUpstream(blobCreated());
    expect((await upload(imageRequest('POST', { contentType: null }))).status).toBe(415);
  });

  it('declara JPEG mas o conteúdo é PNG → 422', async () => {
    const upstream = stubUpstream(blobCreated());
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const res = await upload(imageRequest('POST', { body: png }));
    expect(res.status).toBe(422);
    expect(upstream.githubCalls()).toHaveLength(0);
  });

  it('declara JPEG mas o conteúdo é um SVG com script → 422', async () => {
    const upstream = stubUpstream(blobCreated());
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    const res = await upload(imageRequest('POST', { body: svg }));
    expect(res.status).toBe(422);
    expect(upstream.githubCalls()).toHaveLength(0);
  });

  it('corpo vazio ou curto demais → rejeitado', async () => {
    const upstream = stubUpstream(blobCreated());
    expect((await upload(imageRequest('POST', { body: new Uint8Array(0) }))).status).toBeGreaterThanOrEqual(400);
    expect((await upload(imageRequest('POST', { body: new Uint8Array([0xff, 0xd8]) }))).status).toBe(422);
    expect(upstream.githubCalls()).toHaveLength(0);
  });

  it('sem corpo → 400', async () => {
    stubUpstream(blobCreated());
    expect((await upload(imageRequest('POST', { body: null }))).status).toBe(400);
  });

  it('exatamente no limite é aceito; um byte a mais → 413, medido em bytes e sem gravar', async () => {
    const upstream = stubUpstream(blobCreated());

    expect((await upload(imageRequest('POST', { body: fakeJpeg(IMAGE_UPLOAD.maxBytes) }))).status).toBe(200);

    const calls = upstream.githubCalls().length;
    const res = await upload(imageRequest('POST', { body: fakeJpeg(IMAGE_UPLOAD.maxBytes + 1) }));
    expect(res.status).toBe(413);
    expect((await res.json()).error).toBe('payload_too_large');
    expect(upstream.githubCalls()).toHaveLength(calls);
  });

  it('Content-Length declarado acima do limite → 413 sem ler o corpo', async () => {
    const upstream = stubUpstream(blobCreated());
    const res = await upload(
      imageRequest('POST', { headers: { 'Content-Length': String(IMAGE_UPLOAD.maxBytes + 1) } }),
    );
    expect(res.status).toBe(413);
    expect(upstream.githubCalls()).toHaveLength(0);
  });
});

describe('falhas do GitHub (T64)', () => {
  it.each([
    ['token sem permissão (403)', { status: 403 }, 502, 'upstream_error'],
    ['token revogado (401)', { status: 401 }, 502, 'upstream_error'],
    ['repositório inexistente (404)', { status: 404 }, 502, 'upstream_error'],
    ['limite de requisições (429)', { status: 429 }, 429, 'rate_limited'],
    ['rejeição do GitHub (422)', { status: 422 }, 502, 'upstream_error'],
    ['indisponibilidade (503)', { status: 503 }, 502, 'upstream_error'],
    ['falha de rede', 'network-error' as const, 502, 'upstream_error'],
    ['resposta sem SHA', { status: 201, body: {} }, 502, 'upstream_error'],
    ['SHA malformado', { status: 201, body: { sha: 'nao-e-um-sha' } }, 502, 'upstream_error'],
  ])('%s → %i/%s', async (_label, response, status, code) => {
    stubUpstream(blobCreated(response));
    const res = await upload(imageRequest('POST'));
    expect(res.status).toBe(status);
    expect((await res.json()).error).toBe(code);
  });

  it('repositório inexistente explica o problema sem falar em "catálogo"', async () => {
    stubUpstream(blobCreated({ status: 404 }));
    const body = await (await upload(imageRequest('POST'))).json();
    expect(body.message).toMatch(/repositório não foi encontrado/i);
  });
});

describe('segredos (T53/T65)', () => {
  it('o token do GitHub só vai ao GitHub e não aparece em respostas nem em logs', async () => {
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    const bodies: string[] = [];
    let lastUpstream: ReturnType<typeof stubUpstream> | undefined;

    for (const response of [
      { status: 201, body: { sha: PHOTO_BLOB_SHA } },
      { status: 401, body: { message: `Bad credentials ${GITHUB_TOKEN}` } },
      { status: 500 },
      'network-error' as const,
    ]) {
      lastUpstream = stubUpstream(blobCreated(response));
      const res = await upload(imageRequest('POST'));
      bodies.push(await res.text(), JSON.stringify([...res.headers.entries()]));
    }

    for (const text of bodies) expect(text).not.toContain(GITHUB_TOKEN);
    expect(JSON.stringify(errorLog.mock.calls)).not.toContain(GITHUB_TOKEN);

    for (const call of lastUpstream!.supabaseCalls()) expect(JSON.stringify(call)).not.toContain(GITHUB_TOKEN);
    for (const call of lastUpstream!.githubCalls()) expect(call.headers.authorization).toBe(`Bearer ${GITHUB_TOKEN}`);
  });
});

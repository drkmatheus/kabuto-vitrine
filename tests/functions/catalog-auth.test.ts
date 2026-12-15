import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequest, onRequestGet, onRequestPost } from '../../functions/api/admin/catalog';
import { makeCatalog } from '../../src/test/fixtures';
import {
  ADMIN_TOKEN,
  GITHUB_TOKEN,
  OTHER_TOKEN,
  SITE_ORIGIN,
  STORED_SHA,
  githubFile,
  makeEnv,
  request,
  stubUpstream,
} from './helpers';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const get = (req: Request, env = makeEnv()) => onRequestGet({ request: req, env });
const post = (req: Request, env = makeEnv()) => onRequestPost({ request: req, env });

describe('GET /api/admin/catalog — autenticação (T62/T63)', () => {
  it('sem token → 401 e nenhuma chamada externa', async () => {
    const upstream = stubUpstream({ githubGet: githubFile(makeCatalog()) });
    const res = await get(request('GET', { token: null }));

    expect(res.status).toBe(401);
    expect((await res.json()).error).toBe('unauthorized');
    expect(upstream.calls).toHaveLength(0);
  });

  it.each(['Basic abc', 'Bearer', 'Bearer a b', `Bearer ${'x'.repeat(5000)}`])(
    'Authorization malformado (%s) → 401',
    async (header) => {
      const upstream = stubUpstream();
      const res = await get(request('GET', { token: null, headers: { Authorization: header } }));
      expect(res.status).toBe(401);
      expect(upstream.githubCalls()).toHaveLength(0);
    },
  );

  it('token inválido ou expirado (Supabase 401) → 401 e GitHub não é consultado', async () => {
    const upstream = stubUpstream();
    const res = await get(request('GET', { token: 'token-expirado' }));

    expect(res.status).toBe(401);
    expect(upstream.githubCalls()).toHaveLength(0);
  });

  it('Supabase indisponível → 502, e não trata como autenticado', async () => {
    const upstream = stubUpstream({ users: { [ADMIN_TOKEN]: { status: 500 } } });
    const res = await get(request('GET'));

    expect(res.status).toBe(502);
    expect((await res.json()).error).toBe('upstream_error');
    expect(upstream.githubCalls()).toHaveLength(0);
  });

  it('falha de rede ao validar a sessão → 502', async () => {
    stubUpstream({ users: { [ADMIN_TOKEN]: 'network-error' } });
    expect((await get(request('GET'))).status).toBe(502);
  });

  it('resposta do Supabase sem UUID válido → não autoriza', async () => {
    stubUpstream({ users: { [ADMIN_TOKEN]: { status: 200, body: { id: 'admin@example.com' } } } });
    expect((await get(request('GET'))).status).toBe(502);
  });
});

describe('autorização de administrador (T46/T62)', () => {
  it('usuário autenticado mas fora da lista → 403 em GET e POST', async () => {
    const upstream = stubUpstream({ githubGet: githubFile(makeCatalog()) });

    const getRes = await get(request('GET', { token: OTHER_TOKEN }));
    const postRes = await post(
      request('POST', { token: OTHER_TOKEN, body: { catalog: makeCatalog(), baseVersion: STORED_SHA } }),
    );

    expect(getRes.status).toBe(403);
    expect(postRes.status).toBe(403);
    expect((await postRes.json()).error).toBe('forbidden');
    expect(upstream.githubCalls()).toHaveLength(0);
  });

  it('lista de administradores vazia ou só com e-mails → API desabilitada (500), nunca aberta', async () => {
    const upstream = stubUpstream();
    const res = await get(request('GET'), makeEnv({ ADMIN_USER_IDS: 'admin@example.com' }));

    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe('not_configured');
    expect(upstream.calls).toHaveLength(0);
  });

  it('a resposta de "não configurado" não revela nomes de variáveis', async () => {
    stubUpstream();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await get(request('GET'), makeEnv({ GITHUB_TOKEN: '' }));
    const text = await res.text();
    expect(text).not.toMatch(/GITHUB_TOKEN|SUPABASE|ADMIN_USER_IDS/);
  });
});

describe('origem e método (T47)', () => {
  it('origem desconhecida → 403 antes de qualquer chamada externa', async () => {
    const upstream = stubUpstream({ githubGet: githubFile(makeCatalog()) });
    const res = await get(request('GET', { origin: 'https://site-malicioso.example' }));

    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe('forbidden_origin');
    expect(upstream.calls).toHaveLength(0);
  });

  it('Origin "null" (ex.: iframe sandbox) é recusada', async () => {
    stubUpstream();
    expect((await get(request('GET', { origin: 'null' }))).status).toBe(403);
  });

  it('aceita a própria origem do site', async () => {
    stubUpstream({ githubGet: githubFile(makeCatalog()) });
    expect((await get(request('GET', { origin: SITE_ORIGIN }))).status).toBe(200);
  });

  it('aceita origens listadas em ALLOWED_ORIGIN (ex.: desenvolvimento local)', async () => {
    stubUpstream({ githubGet: githubFile(makeCatalog()) });
    const env = makeEnv({ ALLOWED_ORIGIN: 'http://localhost:5173' });
    expect((await get(request('GET', { origin: 'http://localhost:5173' }), env)).status).toBe(200);
  });

  it('nunca emite cabeçalhos CORS', async () => {
    stubUpstream({ githubGet: githubFile(makeCatalog()) });
    const res = await get(request('GET', { origin: SITE_ORIGIN }));
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it.each(['PUT', 'DELETE', 'PATCH', 'OPTIONS'])('%s → 405 com Allow: GET, POST', async (method) => {
    const upstream = stubUpstream();
    const res = await onRequest({ request: request(method), env: makeEnv() });

    expect(res.status).toBe(405);
    expect(res.headers.get('allow')).toBe('GET, POST');
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
    expect(upstream.calls).toHaveLength(0);
  });

  it('método não suportado de origem estranha → 403 (não 405)', async () => {
    stubUpstream();
    const res = await onRequest({ request: request('OPTIONS', { origin: 'https://x.example' }), env: makeEnv() });
    expect(res.status).toBe(403);
  });
});

describe('segredos (T53/T65)', () => {
  it('o token do GitHub não aparece em nenhuma resposta nem em logs, mesmo nos erros', async () => {
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnLog = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const infoLog = vi.spyOn(console, 'log').mockImplementation(() => {});

    const bodies: string[] = [];
    for (const githubGet of [
      githubFile(makeCatalog()),
      { status: 401, body: { message: `Bad credentials ${GITHUB_TOKEN}` } },
      { status: 500 },
      'network-error' as const,
    ]) {
      stubUpstream({ githubGet });
      const res = await get(request('GET'));
      bodies.push(await res.text(), JSON.stringify([...res.headers.entries()]));
    }

    for (const text of bodies) expect(text).not.toContain(GITHUB_TOKEN);
    const logged = JSON.stringify([errorLog.mock.calls, warnLog.mock.calls, infoLog.mock.calls]);
    expect(logged).not.toContain(GITHUB_TOKEN);
  });

  it('o token do GitHub só é enviado ao GitHub, nunca ao Supabase', async () => {
    const upstream = stubUpstream({ githubGet: githubFile(makeCatalog()) });
    await get(request('GET'));

    for (const call of upstream.supabaseCalls()) {
      expect(JSON.stringify(call)).not.toContain(GITHUB_TOKEN);
    }
    for (const call of upstream.githubCalls()) {
      expect(call.headers.authorization).toBe(`Bearer ${GITHUB_TOKEN}`);
    }
  });
});

import { vi } from 'vitest';
import { serializeCatalog } from '../../functions/api/admin/catalog';
import { utf8ToBase64 } from '../../functions/_shared/encoding';
import type { RawEnv } from '../../functions/_shared/types';
import type { Catalog } from '../../src/domain/catalog';

export const ADMIN_ID = '11111111-1111-4111-8111-111111111111';
export const OTHER_USER_ID = '22222222-2222-4222-8222-222222222222';
export const GITHUB_TOKEN = 'ghp_SUPER_SECRET_TOKEN_VALUE';
export const SITE_ORIGIN = 'https://vitrine.example.pages.dev';
export const CATALOG_URL = `${SITE_ORIGIN}/api/admin/catalog`;
export const STORED_SHA = 'a'.repeat(40);
export const NEW_FILE_SHA = 'b'.repeat(40);

export const ADMIN_TOKEN = 'token-admin';
export const OTHER_TOKEN = 'token-outro-usuario';

export function makeEnv(overrides: Partial<RawEnv> = {}): RawEnv {
  return {
    SUPABASE_URL: 'https://projeto.supabase.co',
    SUPABASE_ANON_KEY: 'anon-key-publica',
    ADMIN_USER_IDS: ADMIN_ID,
    GITHUB_TOKEN,
    GITHUB_OWNER: 'dono',
    GITHUB_REPO: 'vitrine',
    GITHUB_BRANCH: 'main',
    ALLOWED_ORIGIN: '',
    ...overrides,
  };
}

export type UpstreamResponse = { status: number; body?: unknown; headers?: Record<string, string> } | 'network-error';

export interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | null;
}

export interface UpstreamOptions {
  /** Resposta do Supabase para cada token. Token desconhecido → 401. */
  users?: Record<string, UpstreamResponse>;
  githubGet?: UpstreamResponse;
  githubPut?: UpstreamResponse;
  /**
   * Roteador do GitHub por chamada (Git Data API). Quando devolve uma resposta,
   * ela vale; quando devolve `undefined`, cai em `githubGet`/`githubPut`.
   */
  githubRoute?: (call: RecordedCall) => UpstreamResponse | undefined;
}

function respond(spec: UpstreamResponse): Response {
  if (spec === 'network-error') throw new TypeError('network down');
  return new Response(spec.body === undefined ? null : JSON.stringify(spec.body), {
    status: spec.status,
    headers: { 'Content-Type': 'application/json', ...spec.headers },
  });
}

export function githubFile(catalog: Catalog | string, sha = STORED_SHA): UpstreamResponse {
  const text = typeof catalog === 'string' ? catalog : serializeCatalog(catalog);
  return { status: 200, body: { content: utf8ToBase64(text), sha, encoding: 'base64' } };
}

/**
 * Substitui o `fetch` global por um roteador que simula Supabase e GitHub e
 * registra todas as chamadas. Qualquer outra URL falha o teste.
 */
export function stubUpstream(options: UpstreamOptions = {}) {
  const calls: RecordedCall[] = [];
  const users: Record<string, UpstreamResponse> = {
    [ADMIN_TOKEN]: { status: 200, body: { id: ADMIN_ID, email: 'admin@example.com' } },
    [OTHER_TOKEN]: { status: 200, body: { id: OTHER_USER_ID, email: 'outro@example.com' } },
    ...options.users,
  };

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const headers = Object.fromEntries(new Headers(init?.headers).entries());
    const call: RecordedCall = {
      url,
      method: init?.method ?? 'GET',
      headers,
      body: typeof init?.body === 'string' ? init.body : null,
    };
    calls.push(call);

    if (url.startsWith('https://projeto.supabase.co/auth/v1/user')) {
      const token = (headers.authorization ?? '').replace(/^Bearer\s+/i, '');
      return respond(users[token] ?? { status: 401, body: { message: 'invalid JWT' } });
    }
    if (url.startsWith('https://api.github.com/')) {
      const routed = options.githubRoute?.(call);
      if (routed) return respond(routed);
      return call.method === 'PUT'
        ? respond(options.githubPut ?? { status: 200, body: { content: { sha: NEW_FILE_SHA }, commit: { sha: 'c'.repeat(40), html_url: 'https://github.com/dono/vitrine/commit/c' } } })
        : respond(options.githubGet ?? { status: 404 });
    }
    throw new Error(`Chamada de rede inesperada nos testes: ${url}`);
  });

  vi.stubGlobal('fetch', fetchMock);

  return {
    calls,
    supabaseCalls: () => calls.filter((c) => c.url.includes('supabase.co')),
    githubCalls: () => calls.filter((c) => c.url.includes('api.github.com')),
    githubWrites: () => calls.filter((c) => c.url.includes('api.github.com') && c.method === 'PUT'),
  };
}

export function request(
  method: string,
  options: { token?: string | null; origin?: string | null; body?: unknown; rawBody?: string; headers?: Record<string, string> } = {},
): Request {
  const headers: Record<string, string> = { ...options.headers };
  if (options.token !== null) headers.Authorization = `Bearer ${options.token ?? ADMIN_TOKEN}`;
  if (options.origin) headers.Origin = options.origin;

  let body: string | undefined;
  if (options.rawBody !== undefined) {
    body = options.rawBody;
  } else if (options.body !== undefined) {
    body = JSON.stringify(options.body);
  }
  if (body !== undefined && !headers['Content-Type']) headers['Content-Type'] = 'application/json';

  return new Request(CATALOG_URL, { method, headers, body });
}

export const IMAGES_URL = `${SITE_ORIGIN}/api/admin/images`;

/** Bytes que começam como um JPEG (FF D8 FF E0) e têm o tamanho pedido. */
export function fakeJpeg(size = 2048): Uint8Array {
  const bytes = new Uint8Array(size).fill(0x41);
  bytes.set([0xff, 0xd8, 0xff, 0xe0]);
  return bytes;
}

/** Requisição de upload de foto (corpo binário, `image/jpeg` por padrão). */
export function imageRequest(
  method: string,
  options: {
    token?: string | null;
    origin?: string | null;
    body?: Uint8Array | null;
    contentType?: string | null;
    headers?: Record<string, string>;
  } = {},
): Request {
  const headers: Record<string, string> = { ...options.headers };
  if (options.token !== null) headers.Authorization = `Bearer ${options.token ?? ADMIN_TOKEN}`;
  if (options.origin) headers.Origin = options.origin;
  if (options.contentType !== null) headers['Content-Type'] = options.contentType ?? 'image/jpeg';

  const body = options.body === null ? undefined : (options.body ?? fakeJpeg());
  return new Request(IMAGES_URL, { method, headers, body: method === 'GET' ? undefined : body });
}

/**
 * Validação da sessão no servidor (T45).
 *
 * O access token do Supabase é conferido no próprio Supabase Auth
 * (`GET /auth/v1/user`) com a chave pública/anon. Nenhuma chave privilegiada
 * (service role) é necessária nem usada.
 */
import type { Config } from './config';
import type { FetchInit } from './types';

const MAX_TOKEN_LENGTH = 4096;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export type SessionResult =
  | { status: 'ok'; userId: string }
  | { status: 'unauthorized' }
  /** O Supabase não respondeu de forma conclusiva (rede, 5xx). */
  | { status: 'unavailable' };

function extractBearerToken(authorization: string | null): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(authorization?.trim() ?? '');
  const token = match?.[1];
  return token && token.length <= MAX_TOKEN_LENGTH ? token : null;
}

export async function verifySession(
  authorization: string | null,
  config: Config,
): Promise<SessionResult> {
  const token = extractBearerToken(authorization);
  if (!token) return { status: 'unauthorized' };

  let response: Response;
  try {
    const init: FetchInit = {
      headers: { Authorization: `Bearer ${token}`, apikey: config.supabaseAnonKey },
      cf: { cacheTtl: 0 },
    };
    response = await fetch(`${config.supabaseUrl}/auth/v1/user`, init);
  } catch {
    return { status: 'unavailable' };
  }

  if (response.status === 400 || response.status === 401 || response.status === 403) {
    return { status: 'unauthorized' };
  }
  if (response.status !== 200) return { status: 'unavailable' };

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return { status: 'unavailable' };
  }

  const id = (payload as { id?: unknown } | null)?.id;
  if (typeof id !== 'string' || !UUID.test(id.toLowerCase())) return { status: 'unavailable' };
  return { status: 'ok', userId: id.toLowerCase() };
}

/** Autorização (T46): o UUID autenticado precisa estar em `ADMIN_USER_IDS`. */
export function isAdmin(userId: string, config: Config): boolean {
  return config.adminIds.has(userId.toLowerCase());
}

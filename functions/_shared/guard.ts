/**
 * Porta de entrada da API administrativa. Aplica, nesta ordem:
 * configuração → origem → sessão → autorização de administrador.
 * Qualquer falha devolve a resposta de erro já pronta (T45–T47).
 */
import { isAdmin, verifySession } from './auth';
import { loadConfig, type Config } from './config';
import { errorResponse } from './http';
import type { Handler, RawEnv } from './types';

export type GuardResult =
  | { ok: true; config: Config; userId: string }
  | { ok: false; response: Response };

/**
 * Sem `Origin` (chamada fora do navegador) a requisição segue, pois ainda
 * precisa de um token válido. Com `Origin`, só a própria origem do site e as
 * listadas em `ALLOWED_ORIGIN` passam. Nenhum cabeçalho CORS é emitido.
 */
export function isOriginAllowed(request: Request, config: Config): boolean {
  const origin = request.headers.get('Origin');
  if (origin === null) return true;
  return origin === new URL(request.url).origin || config.allowedOrigins.includes(origin);
}

export function resolveConfig(env: RawEnv): { ok: true; config: Config } | { ok: false; response: Response } {
  const result = loadConfig(env);
  if (result.ok) return result;
  // Só os nomes das variáveis vão para o log; nunca os valores.
  console.error('[admin] configuração inválida:', result.problems.join(', '));
  return { ok: false, response: errorResponse('not_configured') };
}

/**
 * Handler para os métodos que o endpoint não aceita (PUT, DELETE, OPTIONS…):
 * 405 sem cabeçalhos CORS. As funções específicas (`onRequestGet`/`onRequestPost`)
 * têm precedência no Cloudflare; só o que sobra chega aqui.
 */
export function rejectUnsupportedMethod(allow: string): Handler {
  return async ({ request, env }) => {
    const resolved = resolveConfig(env);
    if (!resolved.ok) return resolved.response;
    if (!isOriginAllowed(request, resolved.config)) return errorResponse('forbidden_origin');
    return errorResponse('method_not_allowed', undefined, { headers: { Allow: allow } });
  };
}

export async function guardAdminRequest(request: Request, env: RawEnv): Promise<GuardResult> {
  const resolved = resolveConfig(env);
  if (!resolved.ok) return resolved;
  const { config } = resolved;

  if (!isOriginAllowed(request, config)) {
    return { ok: false, response: errorResponse('forbidden_origin') };
  }

  const session = await verifySession(request.headers.get('Authorization'), config);
  if (session.status === 'unauthorized') return { ok: false, response: errorResponse('unauthorized') };
  if (session.status === 'unavailable') {
    return {
      ok: false,
      response: errorResponse('upstream_error', 'Não foi possível validar a sessão agora. Tente novamente.'),
    };
  }

  if (!isAdmin(session.userId, config)) return { ok: false, response: errorResponse('forbidden') };

  return { ok: true, config, userId: session.userId };
}

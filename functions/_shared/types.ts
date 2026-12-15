/**
 * Tipos mínimos das Pages Functions. São estruturais de propósito: valem tanto
 * para o runtime do Cloudflare quanto para os testes em Node.
 */

/** Variáveis de ambiente como o Cloudflare as entrega (todas opcionais). */
export interface RawEnv {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  ADMIN_USER_IDS?: string;
  GITHUB_TOKEN?: string;
  GITHUB_OWNER?: string;
  GITHUB_REPO?: string;
  GITHUB_BRANCH?: string;
  ALLOWED_ORIGIN?: string;
}

export interface HandlerContext {
  request: Request;
  env: RawEnv;
}

export type Handler = (context: HandlerContext) => Promise<Response>;

/** `fetch` do Workers aceita `cf`; o tipo DOM não conhece essa opção. */
export type FetchInit = RequestInit & { cf?: Record<string, unknown> };

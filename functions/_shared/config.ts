/**
 * Configuração da API administrativa (T26, T43, T54).
 *
 * Tudo vem das variáveis de ambiente do Cloudflare Pages (secrets para valores
 * sensíveis; `.dev.vars` no desenvolvimento local). Nada daqui chega ao
 * navegador. A configuração é validada de forma a falhar fechada: qualquer
 * valor ausente ou malformado desabilita a API em vez de aceitá-lo.
 */
import type { RawEnv } from './types';

/**
 * Arquivo do catálogo, fixo no código (T54). O site serve `public/catalog.json`
 * como `/catalog.json`; por isso o caminho não é configurável nem aceito do
 * cliente: um destino diferente deixaria o painel e a vitrine desencontrados.
 */
export const CATALOG_PATH = 'public/catalog.json';

/**
 * Pasta que o Vite serve na raiz do site. As fotos enviadas pelo painel vão
 * para dentro dela, e só no formato validado (`UPLOADED_IMAGE_PATTERN`): o
 * cliente nunca escolhe um destino no repositório (T54).
 */
export const PUBLIC_DIR = 'public';

/** `/images/catalog/img-….jpg` (endereço no site) → `public/images/catalog/img-….jpg` (arquivo no repositório). */
export const imageRepoPath = (sitePath: string): string => `${PUBLIC_DIR}${sitePath}`;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const GITHUB_NAME = /^[A-Za-z0-9_.-]{1,100}$/;
const BRANCH = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$/;

export interface GithubTarget {
  token: string;
  owner: string;
  repo: string;
  branch: string;
  path: string;
}

export interface Config {
  supabaseUrl: string;
  supabaseAnonKey: string;
  /** UUIDs (minúsculos) autorizados a publicar. Nunca e-mails. */
  adminIds: ReadonlySet<string>;
  /** Origens extras aceitas além da própria origem do site. */
  allowedOrigins: readonly string[];
  github: GithubTarget;
}

export type ConfigResult = { ok: true; config: Config } | { ok: false; problems: string[] };

function parseOrigin(value: string, allowHttp: boolean): string | null {
  try {
    const url = new URL(value);
    const httpOk = allowHttp || url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && httpOk)) return null;
    return url.origin;
  } catch {
    return null;
  }
}

/** Subconjunto conservador dos nomes de ref válidos no Git. */
function isSafeBranch(branch: string): boolean {
  return (
    BRANCH.test(branch) &&
    !branch.includes('..') &&
    !branch.includes('//') &&
    !branch.includes('/.') &&
    !branch.endsWith('/') &&
    !branch.endsWith('.') &&
    !branch.endsWith('.lock')
  );
}

/** Valida o ambiente. Em caso de erro devolve só os *nomes* das variáveis. */
export function loadConfig(env: RawEnv): ConfigResult {
  const problems: string[] = [];

  const supabaseUrl = parseOrigin(env.SUPABASE_URL?.trim() ?? '', false);
  if (!supabaseUrl) problems.push('SUPABASE_URL');

  const supabaseAnonKey = env.SUPABASE_ANON_KEY?.trim() ?? '';
  if (!supabaseAnonKey) problems.push('SUPABASE_ANON_KEY');

  const adminIds = new Set(
    (env.ADMIN_USER_IDS ?? '')
      .split(',')
      .map((id) => id.trim().toLowerCase())
      .filter((id) => UUID.test(id)),
  );
  if (adminIds.size === 0) problems.push('ADMIN_USER_IDS');

  const token = env.GITHUB_TOKEN?.trim() ?? '';
  if (!token) problems.push('GITHUB_TOKEN');

  const owner = env.GITHUB_OWNER?.trim() ?? '';
  if (!GITHUB_NAME.test(owner)) problems.push('GITHUB_OWNER');

  const repo = env.GITHUB_REPO?.trim() ?? '';
  if (!GITHUB_NAME.test(repo)) problems.push('GITHUB_REPO');

  const branch = env.GITHUB_BRANCH?.trim() || 'main';
  if (!isSafeBranch(branch)) problems.push('GITHUB_BRANCH');

  const allowedOrigins: string[] = [];
  for (const raw of (env.ALLOWED_ORIGIN ?? '').split(',')) {
    const value = raw.trim();
    if (!value) continue;
    const origin = parseOrigin(value, false);
    if (origin) allowedOrigins.push(origin);
    else problems.push('ALLOWED_ORIGIN');
  }

  if (problems.length > 0 || !supabaseUrl) return { ok: false, problems };

  return {
    ok: true,
    config: {
      supabaseUrl,
      supabaseAnonKey,
      adminIds,
      allowedOrigins,
      github: { token, owner, repo, branch, path: CATALOG_PATH },
    },
  };
}

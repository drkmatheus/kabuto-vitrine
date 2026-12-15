/**
 * Acesso ao repositório do catálogo pela API do GitHub.
 *
 * - Contents API (T49–T51): ler e gravar o `catalog.json` sozinho (um commit).
 * - Git Data API (upload de fotos): enviar blobs soltos e, na publicação, gravar
 *   o catálogo e as fotos novas em UM commit.
 *
 * Repositório, branch e caminho vêm sempre da configuração do servidor
 * (`GithubTarget`), nunca do cliente (T54). O token só existe aqui, no
 * cabeçalho `Authorization` da chamada ao GitHub, e jamais é registrado em log.
 */
import { base64ToUtf8, bytesToBase64, utf8ToBase64 } from './encoding';
import type { GithubTarget } from './config';
import type { FetchInit } from './types';

const API = 'https://api.github.com';

export type GithubFailure =
  | 'not_found'
  | 'conflict'
  | 'rate_limited'
  /** Token sem permissão ou revogado: erro de configuração, não do usuário. */
  | 'forbidden'
  | 'unavailable';

export type GithubResult<T> = { ok: true; value: T } | { ok: false; failure: GithubFailure };

export interface CatalogFile {
  content: string;
  /** SHA do blob: a "versão" que o painel devolve ao publicar. */
  sha: string;
}

export interface CommitResult {
  /** SHA do novo blob do arquivo. */
  fileSha: string;
  commitSha: string | null;
  commitUrl: string | null;
}

const encodeSegments = (path: string): string => path.split('/').map(encodeURIComponent).join('/');

function repoUrl(target: GithubTarget, suffix: string): string {
  return `${API}/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/${suffix}`;
}

function contentsUrl(target: GithubTarget): string {
  return repoUrl(target, `contents/${encodeSegments(target.path)}`);
}

async function github(target: GithubTarget, url: string, init: FetchInit = {}): Promise<Response | null> {
  try {
    return await fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${target.token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'vitrine-cms',
        ...init.headers,
      },
      cf: { cacheTtl: 0 },
    } as FetchInit);
  } catch {
    return null;
  }
}

/**
 * Traduz um status HTTP de erro do GitHub. Só o status é registrado em log.
 * `unprocessable` diz o que significa um 422 naquela operação (na atualização
 * da branch, "não é fast-forward" = alguém publicou antes = conflito).
 */
function failureFor(
  response: Response | null,
  operation: string,
  unprocessable: GithubFailure = 'unavailable',
): GithubFailure {
  if (!response) {
    console.error(`[github] ${operation}: falha de rede`);
    return 'unavailable';
  }
  console.error(`[github] ${operation}: HTTP ${response.status}`);
  if (response.status === 422) return unprocessable;

  const rateLimited =
    response.status === 429 ||
    (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0') ||
    (response.status === 403 && response.headers.has('retry-after'));

  if (rateLimited) return 'rate_limited';
  if (response.status === 401 || response.status === 403) return 'forbidden';
  if (response.status === 404) return 'not_found';
  if (response.status === 409) return 'conflict';
  return 'unavailable';
}

/**
 * Lê o arquivo do catálogo (conteúdo + SHA atual), por padrão na ponta da
 * branch configurada. `ref` pode ser um commit para ler exatamente aquele estado.
 */
export async function readCatalogFile(
  target: GithubTarget,
  ref: string = target.branch,
): Promise<GithubResult<CatalogFile>> {
  const url = `${contentsUrl(target)}?ref=${encodeURIComponent(ref)}`;
  const response = await github(target, url);
  if (!response || response.status !== 200) return { ok: false, failure: failureFor(response, 'leitura') };

  try {
    const payload = (await response.json()) as { content?: unknown; sha?: unknown; encoding?: unknown };
    if (typeof payload.content !== 'string' || typeof payload.sha !== 'string' || payload.encoding !== 'base64') {
      console.error('[github] leitura: resposta inesperada');
      return { ok: false, failure: 'unavailable' };
    }
    return { ok: true, value: { content: base64ToUtf8(payload.content), sha: payload.sha } };
  } catch {
    console.error('[github] leitura: corpo ilegível');
    return { ok: false, failure: 'unavailable' };
  }
}

/**
 * Grava o arquivo informando o SHA em que o painel se baseou. Se o arquivo
 * mudou desde então, o GitHub responde 409 e nada é sobrescrito.
 */
export async function writeCatalogFile(
  target: GithubTarget,
  input: { baseSha: string; content: string; message: string },
): Promise<GithubResult<CommitResult>> {
  const response = await github(target, contentsUrl(target), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: input.message,
      content: utf8ToBase64(input.content),
      sha: input.baseSha,
      branch: target.branch,
    }),
  });
  if (!response || !response.ok) return { ok: false, failure: failureFor(response, 'gravação') };

  try {
    const payload = (await response.json()) as {
      content?: { sha?: unknown };
      commit?: { sha?: unknown; html_url?: unknown };
    };
    const fileSha = payload.content?.sha;
    if (typeof fileSha !== 'string') {
      console.error('[github] gravação: resposta inesperada');
      return { ok: false, failure: 'unavailable' };
    }
    const commitSha = typeof payload.commit?.sha === 'string' ? payload.commit.sha : null;
    const commitUrl = typeof payload.commit?.html_url === 'string' ? payload.commit.html_url : null;
    return { ok: true, value: { fileSha, commitSha, commitUrl } };
  } catch {
    console.error('[github] gravação: corpo ilegível');
    return { ok: false, failure: 'unavailable' };
  }
}

// ─── Git Data API: fotos enviadas pelo painel ───────────────────────────────

const SHA = /^[0-9a-f]{40}$/;

const fail = (failure: GithubFailure): { ok: false; failure: GithubFailure } => ({ ok: false, failure });

/** Navega por um JSON desconhecido (`dig(p, 'tree', 'sha')`) sem assumir sua forma. */
function dig(payload: unknown, ...keys: string[]): unknown {
  let current = payload;
  for (const key of keys) {
    if (typeof current !== 'object' || current === null) return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

const asSha = (value: unknown): string | null => (typeof value === 'string' && SHA.test(value) ? value : null);

/** Lê o corpo da resposta e extrai um valor; qualquer formato inesperado vira falha. */
async function extract<T>(
  response: Response,
  operation: string,
  pick: (payload: unknown) => T | null,
): Promise<GithubResult<T>> {
  try {
    const value = pick(await response.json());
    if (value !== null) return { ok: true, value };
  } catch {
    // corpo ilegível: tratado abaixo, como qualquer outra resposta inesperada
  }
  console.error(`[github] ${operation}: resposta inesperada`);
  return fail('unavailable');
}

/** SHA do commit mais recente da branch configurada. */
export async function getBranchHead(target: GithubTarget): Promise<GithubResult<string>> {
  const response = await github(target, repoUrl(target, `git/ref/heads/${encodeSegments(target.branch)}`));
  if (!response || response.status !== 200) return fail(failureFor(response, 'leitura da branch'));
  return extract(response, 'leitura da branch', (payload) => asSha(dig(payload, 'object', 'sha')));
}

/**
 * Guarda um arquivo no repositório como *blob* solto: não cria commit, não muda
 * nenhuma branch e não dispara deploy. Devolve o SHA, que identifica o conteúdo.
 */
export async function createBlob(target: GithubTarget, bytes: Uint8Array): Promise<GithubResult<string>> {
  const response = await github(target, repoUrl(target, 'git/blobs'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: bytesToBase64(bytes), encoding: 'base64' }),
  });
  if (!response || !response.ok) return fail(failureFor(response, 'envio de blob'));
  return extract(response, 'envio de blob', (payload) => asSha(dig(payload, 'sha')));
}

export interface TreeFile {
  /** Caminho no repositório (ex.: `public/images/catalog/img-….jpg`). */
  path: string;
  /** Blob já enviado com `createBlob`. */
  blobSha: string;
}

export interface NewCommit {
  commitSha: string;
  commitUrl: string | null;
}

/**
 * Cria UM commit com todos os arquivos informados sobre `headSha` e avança a
 * branch para ele, sem `force`. Se a branch andou desde `headSha` (alguém
 * publicou no meio), o GitHub recusa a atualização (422) e o resultado é
 * `conflict`: nada é sobrescrito e as fotos continuam disponíveis como blobs.
 */
export async function commitFiles(
  target: GithubTarget,
  input: { headSha: string; message: string; files: readonly TreeFile[] },
): Promise<GithubResult<NewCommit>> {
  const json = { 'Content-Type': 'application/json' };

  const parent = await github(target, repoUrl(target, `git/commits/${input.headSha}`));
  if (!parent || parent.status !== 200) return fail(failureFor(parent, 'leitura do commit'));
  const baseTree = await extract(parent, 'leitura do commit', (payload) => asSha(dig(payload, 'tree', 'sha')));
  if (!baseTree.ok) return baseTree;

  const treeResponse = await github(target, repoUrl(target, 'git/trees'), {
    method: 'POST',
    headers: json,
    body: JSON.stringify({
      base_tree: baseTree.value,
      tree: input.files.map((file) => ({ path: file.path, mode: '100644', type: 'blob', sha: file.blobSha })),
    }),
  });
  if (!treeResponse || !treeResponse.ok) return fail(failureFor(treeResponse, 'criação da árvore'));
  const tree = await extract(treeResponse, 'criação da árvore', (payload) => asSha(dig(payload, 'sha')));
  if (!tree.ok) return tree;

  const commitResponse = await github(target, repoUrl(target, 'git/commits'), {
    method: 'POST',
    headers: json,
    body: JSON.stringify({ message: input.message, tree: tree.value, parents: [input.headSha] }),
  });
  if (!commitResponse || !commitResponse.ok) return fail(failureFor(commitResponse, 'criação do commit'));
  const commit = await extract<NewCommit>(commitResponse, 'criação do commit', (payload) => {
    const commitSha = asSha(dig(payload, 'sha'));
    if (!commitSha) return null;
    const url = dig(payload, 'html_url');
    return { commitSha, commitUrl: typeof url === 'string' ? url : null };
  });
  if (!commit.ok) return commit;

  const update = await github(target, repoUrl(target, `git/refs/heads/${encodeSegments(target.branch)}`), {
    method: 'PATCH',
    headers: json,
    body: JSON.stringify({ sha: commit.value.commitSha, force: false }),
  });
  if (!update || !update.ok) return fail(failureFor(update, 'atualização da branch', 'conflict'));

  return commit;
}

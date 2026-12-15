/**
 * Pages Function `/api/admin/catalog`.
 *
 *   GET  → catálogo atual lido do GitHub + `version` (SHA do arquivo).
 *   POST → valida e grava o catálogo no GitHub (um commit), o que dispara o
 *          novo deploy da vitrine no Cloudflare Pages.
 *
 * Segurança (T45–T54): sessão validada no Supabase, autorização por UUID em
 * `ADMIN_USER_IDS`, origem restrita, payload validado com o mesmo schema do
 * frontend (estrito e limitado), destino do commit fixo no servidor, controle
 * otimista de concorrência por `baseVersion` e segredos apenas no ambiente.
 *
 * Sem fotos novas, o POST grava só o `catalog.json` (Contents API, um commit).
 * Com fotos já enviadas por `/api/admin/images`, o catálogo e as fotos entram
 * no MESMO commit (Git Data API): a vitrine nunca aponta para foto que ainda
 * não existe e há um único deploy.
 */
import { CatalogSchema, describeIssues, type Catalog } from '../../../src/domain/catalog';
import { diffCatalog, summarizeDiff } from '../../../src/domain/catalogDraft';
import {
  PublishRequestSchema,
  type CatalogSnapshot,
  type ImageRef,
  type PublishResponse,
} from '../../../src/domain/publishContract';
import { findImageProblem } from '../../../src/domain/stagedImages';
import { imageRepoPath, type GithubTarget } from '../../_shared/config';
import { guardAdminRequest, rejectUnsupportedMethod } from '../../_shared/guard';
import { errorResponse, jsonResponse, readJsonBody } from '../../_shared/http';
import {
  commitFiles,
  createBlob,
  getBranchHead,
  readCatalogFile,
  writeCatalogFile,
} from '../../_shared/github';
import { githubFailureResponse } from '../../_shared/githubErrors';
import type { Handler } from '../../_shared/types';

/** Teto do corpo da requisição (o catálogo no limite tem bem menos que isso). */
export const MAX_BODY_BYTES = 512 * 1024;

/** Formato estável do arquivo versionado: indentado e com quebra de linha final. */
export function serializeCatalog(catalog: Catalog): string {
  return `${JSON.stringify(catalog, null, 2)}\n`;
}

function parseStoredCatalog(content: string): Catalog | null {
  try {
    const parsed = CatalogSchema.safeParse(JSON.parse(content));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * Publicação com fotos novas: um único commit com o catálogo e as imagens.
 *
 * O ponto de partida é a ponta da branch; o catálogo é lido NESSE commit, então
 * "a versão confere" e "nada mudou depois" valem para o mesmo instante. Se a
 * branch andar entre a leitura e a gravação, o GitHub recusa a atualização e o
 * resultado é 409, como no fluxo sem fotos.
 */
async function publishWithImages(
  target: GithubTarget,
  input: { catalog: Catalog; baseVersion: string; images: readonly ImageRef[] },
): Promise<Response> {
  const head = await getBranchHead(target);
  if (!head.ok) return githubFailureResponse(head.failure);

  const current = await readCatalogFile(target, head.value);
  if (!current.ok) return githubFailureResponse(current.failure);
  if (current.value.sha !== input.baseVersion) return errorResponse('conflict');

  const catalogBlob = await createBlob(target, new TextEncoder().encode(serializeCatalog(input.catalog)));
  if (!catalogBlob.ok) return githubFailureResponse(catalogBlob.failure);

  const stored = parseStoredCatalog(current.value.content);
  const diff = stored ? diffCatalog(stored, input.catalog) : null;
  const photos = input.images.length === 1 ? '1 foto nova' : `${input.images.length} fotos novas`;
  const summary = [diff ? (diff.hasChanges ? summarizeDiff(diff) : null) : 'catálogo reescrito', photos]
    .filter(Boolean)
    .join(', ');

  const committed = await commitFiles(target, {
    headSha: head.value,
    message: `Atualiza catálogo da vitrine: ${summary}`,
    files: [
      { path: target.path, blobSha: catalogBlob.value },
      ...input.images.map((image) => ({ path: imageRepoPath(image.path), blobSha: image.blobSha })),
    ],
  });
  if (!committed.ok) return githubFailureResponse(committed.failure);

  const response: PublishResponse = {
    ok: true,
    committed: true,
    version: catalogBlob.value,
    commitSha: committed.value.commitSha,
    commitUrl: committed.value.commitUrl,
  };
  return jsonResponse(response);
}

export const onRequestGet: Handler = async ({ request, env }) => {
  const guard = await guardAdminRequest(request, env);
  if (!guard.ok) return guard.response;

  const file = await readCatalogFile(guard.config.github);
  if (!file.ok) return githubFailureResponse(file.failure);

  const catalog = parseStoredCatalog(file.value.content);
  if (!catalog) {
    return errorResponse(
      'upstream_error',
      'O arquivo do catálogo no repositório está inválido. Corrija-o diretamente no GitHub.',
    );
  }

  const snapshot: CatalogSnapshot = { catalog, version: file.value.sha };
  return jsonResponse(snapshot);
};

export const onRequestPost: Handler = async ({ request, env }) => {
  const guard = await guardAdminRequest(request, env);
  if (!guard.ok) return guard.response;

  const body = await readJsonBody(request, MAX_BODY_BYTES);
  if (!body.ok) {
    if (body.reason === 'too_large') return errorResponse('payload_too_large');
    if (body.reason === 'unsupported_type') {
      return errorResponse('validation', 'Envie o conteúdo como application/json.', { status: 415 });
    }
    return errorResponse('validation', 'JSON inválido no corpo da requisição.', { status: 400 });
  }

  const parsed = PublishRequestSchema.safeParse(body.value);
  if (!parsed.success) {
    return errorResponse('validation', `Catálogo inválido: ${describeIssues(parsed.error)}`);
  }
  const { catalog, baseVersion, images = [] } = parsed.data;

  const imageProblem = findImageProblem(catalog, images);
  if (imageProblem) return errorResponse('validation', imageProblem);
  if (images.length > 0) return publishWithImages(guard.config.github, { catalog, baseVersion, images });

  const current = await readCatalogFile(guard.config.github);
  if (!current.ok) return githubFailureResponse(current.failure);

  // Alguém publicou depois que este painel carregou os dados: não sobrescreve.
  if (current.value.sha !== baseVersion) return errorResponse('conflict');

  const content = serializeCatalog(catalog);
  const storedCatalog = parseStoredCatalog(current.value.content);

  if (storedCatalog && serializeCatalog(storedCatalog) === content) {
    const unchanged: PublishResponse = {
      ok: true,
      committed: false,
      version: current.value.sha,
      commitSha: null,
      commitUrl: null,
    };
    return jsonResponse(unchanged);
  }

  const summary = storedCatalog ? summarizeDiff(diffCatalog(storedCatalog, catalog)) : 'catálogo reescrito';
  const written = await writeCatalogFile(guard.config.github, {
    baseSha: baseVersion,
    content,
    message: `Atualiza catálogo da vitrine: ${summary}`,
  });
  if (!written.ok) return githubFailureResponse(written.failure);

  const response: PublishResponse = {
    ok: true,
    committed: true,
    version: written.value.fileSha,
    commitSha: written.value.commitSha,
    commitUrl: written.value.commitUrl,
  };
  return jsonResponse(response);
};

/** Qualquer outro método (PUT, DELETE, OPTIONS…) é recusado, sem cabeçalhos CORS. */
export const onRequest: Handler = rejectUnsupportedMethod('GET, POST');

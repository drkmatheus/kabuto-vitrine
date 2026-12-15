import { z } from 'zod';
import { CatalogSchema, type Catalog } from '@/domain/catalog';
import {
  UPLOADED_IMAGE_PATTERN,
  VERSION_PATTERN,
  imagePathForBlob,
  type ApiErrorCode,
  type CatalogSnapshot,
  type ImageRef,
  type PublishResponse,
  type UploadResponse,
} from '@/domain/publishContract';

/** Cliente das Pages Functions `/api/admin/catalog` (T55) e `/api/admin/images` (upload de foto). */

export type ApiFailureCode = ApiErrorCode | 'network' | 'invalid_response';

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number | null; code: ApiFailureCode; message: string };

const CATALOG_ENDPOINT = '/api/admin/catalog';
const IMAGES_ENDPOINT = '/api/admin/images';
const TIMEOUT_MS = 30_000;

const SnapshotSchema = z.object({ catalog: CatalogSchema, version: z.string().regex(VERSION_PATTERN) });

const UploadResponseSchema = z
  .object({
    ok: z.literal(true),
    path: z.string().regex(UPLOADED_IMAGE_PATTERN),
    blobSha: z.string().regex(VERSION_PATTERN),
    bytes: z.number().int().nonnegative(),
  })
  .refine((response) => response.path === imagePathForBlob(response.blobSha));

const PublishResponseSchema = z.object({
  ok: z.literal(true),
  committed: z.boolean(),
  version: z.string().regex(VERSION_PATTERN),
  commitSha: z.string().nullable(),
  commitUrl: z.string().nullable(),
});

const ErrorBodySchema = z.object({ error: z.string(), message: z.string() });

const KNOWN_CODES: readonly ApiErrorCode[] = [
  'not_configured',
  'unauthorized',
  'forbidden',
  'forbidden_origin',
  'method_not_allowed',
  'validation',
  'payload_too_large',
  'not_found',
  'conflict',
  'rate_limited',
  'upstream_error',
];

function codeFromStatus(status: number): ApiFailureCode {
  switch (status) {
    case 401:
      return 'unauthorized';
    case 403:
      return 'forbidden';
    case 404:
      return 'not_found';
    case 409:
      return 'conflict';
    case 413:
      return 'payload_too_large';
    case 429:
      return 'rate_limited';
    case 400:
    case 415:
    case 422:
      return 'validation';
    default:
      return 'upstream_error';
  }
}

const FALLBACK_MESSAGES: Partial<Record<ApiFailureCode, string>> = {
  unauthorized: 'Sua sessão expirou. Entre novamente para continuar.',
  forbidden: 'Esta conta não tem permissão para gerenciar o catálogo.',
  conflict: 'O catálogo foi alterado por outra publicação.',
  validation: 'Os dados enviados não passaram na validação.',
  payload_too_large: 'A foto é grande demais. Escolha outra.',
  network: 'Falha de conexão. Verifique sua internet e tente novamente.',
};

type CallInit = { method: 'GET' } | { method: 'POST'; body: BodyInit; contentType: string };

async function call<T>(
  endpoint: string,
  accessToken: string,
  parse: (payload: unknown) => T | null,
  init: CallInit,
): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
        ...(init.method === 'POST' ? { 'Content-Type': init.contentType } : {}),
      },
      body: init.method === 'POST' ? init.body : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return { ok: false, status: null, code: 'network', message: FALLBACK_MESSAGES.network! };
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // Corpo vazio ou não JSON: tratado abaixo conforme o status.
  }

  if (!response.ok) {
    const body = ErrorBodySchema.safeParse(payload);
    const code: ApiFailureCode =
      body.success && (KNOWN_CODES as readonly string[]).includes(body.data.error)
        ? (body.data.error as ApiErrorCode)
        : codeFromStatus(response.status);
    const message =
      (body.success ? body.data.message : null) ??
      FALLBACK_MESSAGES[code] ??
      `Falha na requisição (HTTP ${response.status}).`;
    return { ok: false, status: response.status, code, message };
  }

  const data = parse(payload);
  if (data === null) {
    return {
      ok: false,
      status: response.status,
      code: 'invalid_response',
      message: 'O servidor respondeu em um formato inesperado.',
    };
  }
  return { ok: true, data };
}

/** Catálogo atual lido do GitHub, com a versão (SHA) usada no controle de conflito. */
export function adminFetchCatalog(accessToken: string): Promise<ApiResult<CatalogSnapshot>> {
  return call(
    CATALOG_ENDPOINT,
    accessToken,
    (payload) => {
      const parsed = SnapshotSchema.safeParse(payload);
      return parsed.success ? parsed.data : null;
    },
    { method: 'GET' },
  );
}

/**
 * Publica o catálogo: o servidor valida de novo e cria um commit no GitHub.
 * `images` são as fotos novas já enviadas com `adminUploadImage`; entram no
 * mesmo commit. Sem fotos, o corpo é exatamente o de sempre.
 */
export function adminPublishCatalog(
  accessToken: string,
  catalog: Catalog,
  baseVersion: string,
  images: readonly ImageRef[] = [],
): Promise<ApiResult<PublishResponse>> {
  return call(
    CATALOG_ENDPOINT,
    accessToken,
    (payload) => {
      const parsed = PublishResponseSchema.safeParse(payload);
      return parsed.success ? parsed.data : null;
    },
    {
      method: 'POST',
      contentType: 'application/json',
      body: JSON.stringify(images.length > 0 ? { catalog, baseVersion, images } : { catalog, baseVersion }),
    },
  );
}

/**
 * Envia uma foto (JPEG já reduzido). O servidor a guarda como blob solto, sem
 * commit nem deploy, e devolve o caminho que o produto passa a usar.
 */
export function adminUploadImage(accessToken: string, photo: Blob): Promise<ApiResult<UploadResponse>> {
  return call(
    IMAGES_ENDPOINT,
    accessToken,
    (payload) => {
      const parsed = UploadResponseSchema.safeParse(payload);
      return parsed.success ? parsed.data : null;
    },
    { method: 'POST', contentType: 'image/jpeg', body: photo },
  );
}

/**
 * Respostas JSON padronizadas (T52) e leitura limitada do corpo (T48).
 */
import type { ApiErrorBody, ApiErrorCode } from '../../src/domain/publishContract';

const SECURITY_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
} as const;

export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...SECURITY_HEADERS, ...headers },
  });
}

const ERRORS: Record<ApiErrorCode, { status: number; message: string }> = {
  not_configured: { status: 500, message: 'A API administrativa não está configurada.' },
  unauthorized: { status: 401, message: 'Sessão ausente, inválida ou expirada. Entre novamente.' },
  forbidden: { status: 403, message: 'Este usuário não tem permissão para publicar.' },
  forbidden_origin: { status: 403, message: 'Origem da requisição não permitida.' },
  method_not_allowed: { status: 405, message: 'Método não permitido neste endpoint.' },
  validation: { status: 422, message: 'Os dados enviados não passaram na validação.' },
  payload_too_large: { status: 413, message: 'O conteúdo enviado excede o limite permitido.' },
  not_found: { status: 404, message: 'Arquivo do catálogo não encontrado no repositório.' },
  conflict: {
    status: 409,
    message: 'O catálogo foi alterado por outra publicação. Recarregue os dados antes de publicar.',
  },
  rate_limited: { status: 429, message: 'Limite de requisições excedido. Aguarde e tente novamente.' },
  upstream_error: { status: 502, message: 'Falha ao comunicar com um serviço externo.' },
};

/** Resposta de erro. `status` pode ser sobrescrito (ex.: 400 para JSON malformado). */
export function errorResponse(
  code: ApiErrorCode,
  message?: string,
  options: { status?: number; headers?: Record<string, string> } = {},
): Response {
  const entry = ERRORS[code];
  const body: ApiErrorBody = { error: code, message: message ?? entry.message };
  return jsonResponse(body, options.status ?? entry.status, options.headers);
}

export type BodyFailure = 'too_large' | 'unsupported_type' | 'malformed';

export type BodyResult = { ok: true; value: unknown } | { ok: false; reason: BodyFailure };

export type BinaryBodyResult = { ok: true; bytes: Uint8Array } | { ok: false; reason: BodyFailure };

/**
 * Lê o corpo sem confiar no `Content-Length`: o fluxo é interrompido assim que
 * o limite em *bytes* é ultrapassado.
 */
async function readLimitedBytes(request: Request, maxBytes: number): Promise<BinaryBodyResult> {
  const declared = Number(request.headers.get('Content-Length'));
  if (Number.isFinite(declared) && declared > maxBytes) return { ok: false, reason: 'too_large' };

  if (!request.body) return { ok: false, reason: 'malformed' };

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > maxBytes) {
        await reader.cancel();
        return { ok: false, reason: 'too_large' };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, reason: 'malformed' };
  }

  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, bytes };
}

/** Lê e interpreta o corpo JSON (T48). */
export async function readJsonBody(request: Request, maxBytes: number): Promise<BodyResult> {
  const contentType = request.headers.get('Content-Type') ?? '';
  if (!/^application\/json\b/i.test(contentType)) return { ok: false, reason: 'unsupported_type' };

  const read = await readLimitedBytes(request, maxBytes);
  if (!read.ok) return read;

  try {
    return { ok: true, value: JSON.parse(new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(read.bytes)) };
  } catch {
    return { ok: false, reason: 'malformed' };
  }
}

/** Lê um corpo binário (upload de foto) cujo `Content-Type` seja exatamente `mimeType`. */
export async function readBinaryBody(
  request: Request,
  maxBytes: number,
  mimeType: string,
): Promise<BinaryBodyResult> {
  const contentType = (request.headers.get('Content-Type') ?? '').split(';')[0]?.trim().toLowerCase();
  if (contentType !== mimeType) return { ok: false, reason: 'unsupported_type' };
  return readLimitedBytes(request, maxBytes);
}

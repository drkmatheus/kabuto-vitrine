/**
 * Pages Function `/api/admin/images` — upload de foto do prato.
 *
 *   POST (corpo = JPEG, `Content-Type: image/jpeg`) → guarda a foto no GitHub
 *   como *blob* solto e devolve `{ path, blobSha }`.
 *
 * Nada é commitado aqui: o blob não aparece no repositório nem dispara deploy.
 * Ele só entra no site quando a publicação (`/api/admin/catalog`) o inclui no
 * commit do catálogo, o que mantém o princípio "nada é gravado antes de
 * publicar". Um blob que nunca for publicado é descartado pelo próprio GitHub.
 *
 * O navegador já reduz e regrava a foto como JPEG; o servidor não confia nisso:
 * sessão, permissão e origem são conferidas, o tamanho é limitado em bytes, o
 * tipo declarado e a assinatura do arquivo precisam ser de JPEG, e o nome do
 * arquivo é derivado do conteúdo (nunca escolhido pelo cliente).
 */
import { IMAGE_UPLOAD, imagePathForBlob, type UploadResponse } from '../../../src/domain/publishContract';
import { guardAdminRequest, rejectUnsupportedMethod } from '../../_shared/guard';
import { errorResponse, jsonResponse, readBinaryBody } from '../../_shared/http';
import { createBlob } from '../../_shared/github';
import { githubFailureResponse } from '../../_shared/githubErrors';
import type { Handler } from '../../_shared/types';

/** Todo JPEG começa com FF D8 FF. */
function looksLikeJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

export const onRequestPost: Handler = async ({ request, env }) => {
  const guard = await guardAdminRequest(request, env);
  if (!guard.ok) return guard.response;

  const body = await readBinaryBody(request, IMAGE_UPLOAD.maxBytes, 'image/jpeg');
  if (!body.ok) {
    if (body.reason === 'too_large') {
      return errorResponse('payload_too_large', 'A foto é grande demais. Escolha outra ou reduza o tamanho.');
    }
    if (body.reason === 'unsupported_type') {
      return errorResponse('validation', 'Envie a foto como image/jpeg.', { status: 415 });
    }
    return errorResponse('validation', 'Não foi possível ler a foto enviada.', { status: 400 });
  }
  if (!looksLikeJpeg(body.bytes)) {
    return errorResponse('validation', 'O arquivo enviado não é uma imagem JPEG válida.');
  }

  const blob = await createBlob(guard.config.github, body.bytes);
  if (!blob.ok) {
    // 404 na criação do blob = repositório inexistente ou sem acesso (não é "catálogo ausente").
    if (blob.failure === 'not_found') {
      return errorResponse(
        'upstream_error',
        'O repositório não foi encontrado. Verifique o proprietário, o nome e o token configurados no servidor.',
      );
    }
    return githubFailureResponse(blob.failure);
  }

  const response: UploadResponse = {
    ok: true,
    path: imagePathForBlob(blob.value),
    blobSha: blob.value,
    bytes: body.bytes.length,
  };
  return jsonResponse(response);
};

/** Qualquer outro método é recusado, sem cabeçalhos CORS. */
export const onRequest: Handler = rejectUnsupportedMethod('POST');

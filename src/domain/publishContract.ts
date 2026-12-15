import { z } from 'zod';
import { CatalogSchema, type Catalog } from './catalog';

/**
 * Contrato entre o painel e a Pages Function `/api/admin/catalog`.
 * Compartilhado pelos dois lados para que não divirjam.
 */

/** SHA-1 (hex) do blob do arquivo no GitHub. É a "versão" do catálogo. */
export const VERSION_PATTERN = /^[0-9a-f]{40}$/;

/** Resposta do GET: catálogo atual + versão em que ele foi lido. */
export type CatalogSnapshot = {
  catalog: Catalog;
  version: string;
};

/**
 * Fotos enviadas pelo painel (upload de imagem).
 *
 * O navegador reduz a foto e a regrava como JPEG; a Function a guarda no GitHub
 * como *blob* e devolve o caminho. O nome vem do conteúdo (SHA do blob): a mesma
 * foto sempre resulta no mesmo caminho e uma foto nova nunca reaproveita o nome
 * (nem o cache de um dia) de outra.
 */
export const IMAGE_UPLOAD = {
  /** Tamanho máximo do JPEG que a Function aceita. */
  maxBytes: 400 * 1024,
  /** Fotos novas por publicação. */
  maxPerPublish: 20,
} as const;

/** Só o formato gerado pelo painel; imagens colocadas à mão no repositório seguem `IMAGE_PATH_PATTERN`. */
export const UPLOADED_IMAGE_PATTERN = /^\/images\/catalog\/img-[0-9a-f]{12}\.jpg$/;

export function imagePathForBlob(blobSha: string): string {
  return `/images/catalog/img-${blobSha.slice(0, 12)}.jpg`;
}

/** Resposta do upload: o caminho a gravar no produto e o blob que a publicação vai referenciar. */
export type UploadResponse = {
  ok: true;
  path: string;
  blobSha: string;
  bytes: number;
};

/** Foto já enviada, a ser incluída no commit da publicação. */
export const ImageRefSchema = z
  .strictObject({
    path: z.string().regex(UPLOADED_IMAGE_PATTERN),
    blobSha: z.string().regex(VERSION_PATTERN),
  })
  .refine((ref) => ref.path === imagePathForBlob(ref.blobSha), {
    error: 'O caminho não corresponde ao conteúdo da foto.',
    path: ['path'],
  });

export type ImageRef = z.infer<typeof ImageRefSchema>;

/**
 * Corpo do POST. `baseVersion` é a versão que o painel carregou; se o arquivo
 * mudou desde então, a Function responde 409 em vez de sobrescrever (T51).
 * O destino (repositório, branch, caminho) nunca vem do cliente: o schema é
 * estrito e rejeita qualquer campo a mais. `images` lista as fotos novas já
 * enviadas; elas entram no mesmo commit do catálogo.
 */
export const PublishRequestSchema = z.strictObject({
  catalog: CatalogSchema,
  baseVersion: z.string().regex(VERSION_PATTERN),
  images: z.array(ImageRefSchema).max(IMAGE_UPLOAD.maxPerPublish).optional(),
});

export type PublishRequest = z.infer<typeof PublishRequestSchema>;

/** Resposta de sucesso do POST. */
export type PublishResponse = {
  ok: true;
  /** `false` quando o catálogo enviado era idêntico ao publicado (sem commit). */
  committed: boolean;
  /** Nova versão do arquivo (use como `baseVersion` na próxima publicação). */
  version: string;
  commitSha: string | null;
  commitUrl: string | null;
};

/** Códigos de erro padronizados da API (T52). */
export type ApiErrorCode =
  | 'not_configured'
  | 'unauthorized'
  | 'forbidden'
  | 'forbidden_origin'
  | 'method_not_allowed'
  | 'validation'
  | 'payload_too_large'
  | 'not_found'
  | 'conflict'
  | 'rate_limited'
  | 'upstream_error';

export type ApiErrorBody = {
  error: ApiErrorCode;
  message: string;
};

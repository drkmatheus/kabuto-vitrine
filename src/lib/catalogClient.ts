import { CatalogSchema, describeIssues, type Catalog } from '@/domain/catalog';

/**
 * Leitura do catálogo publicado (`/catalog.json`, servido pelo próprio site).
 * Trata os quatro cenários de T12: falha de rede/HTTP, arquivo inválido e,
 * na interface, catálogo vazio e imagem indisponível.
 */

export type LoadCatalogResult =
  | { ok: true; catalog: Catalog }
  | { ok: false; kind: 'network' | 'http' | 'invalid'; message: string };

const CATALOG_URL = '/catalog.json';

const MESSAGES = {
  unreachable: 'Não foi possível carregar o cardápio. Verifique sua conexão e tente novamente.',
  unavailable: 'O cardápio está indisponível no momento. Tente novamente em instantes.',
  invalid: 'O cardápio está temporariamente indisponível. Já estamos cuidando disso.',
} as const;

export async function loadCatalog(signal?: AbortSignal, url: string = CATALOG_URL): Promise<LoadCatalogResult> {
  let response: Response;
  try {
    response = await fetch(url, { cache: 'no-store', signal });
  } catch (error) {
    if (signal?.aborted) throw error;
    return { ok: false, kind: 'network', message: MESSAGES.unreachable };
  }

  if (!response.ok) {
    console.error(`[catálogo] HTTP ${response.status} ao ler ${url}`);
    return { ok: false, kind: 'http', message: MESSAGES.unavailable };
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    console.error('[catálogo] o arquivo não é um JSON válido');
    return { ok: false, kind: 'invalid', message: MESSAGES.invalid };
  }

  const parsed = CatalogSchema.safeParse(json);
  if (!parsed.success) {
    // O detalhe técnico fica no console; o visitante vê uma mensagem simples.
    console.error('[catálogo] estrutura inválida:', describeIssues(parsed.error));
    return { ok: false, kind: 'invalid', message: MESSAGES.invalid };
  }

  return { ok: true, catalog: parsed.data };
}

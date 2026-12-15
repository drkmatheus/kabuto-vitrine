/** Conversão bytes/UTF-8 ⇄ base64, como a API do GitHub espera. */

const CHUNK = 0x8000;

/** Em blocos: `String.fromCharCode(...bytes)` estoura a pilha com arquivos grandes. */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let start = 0; start < bytes.length; start += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(start, start + CHUNK));
  }
  return btoa(binary);
}

export function utf8ToBase64(input: string): string {
  return bytesToBase64(new TextEncoder().encode(input));
}

/** `atob` ignora as quebras de linha que o GitHub insere no base64. */
export function base64ToUtf8(input: string): string {
  const binary = atob(input);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

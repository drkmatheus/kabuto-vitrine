/// <reference types="vite/client" />

/**
 * Variáveis públicas (embutidas no bundle, visíveis a qualquer visitante).
 * Segredos NUNCA entram aqui: o token do GitHub existe apenas nas Pages Functions.
 */
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** `false` remove o aviso de "conteúdo de demonstração". */
  readonly VITE_DEMO_CONTENT?: string;
  readonly VITE_CONTACT_EMAIL?: string;
  /** Número com DDI e DDD, só dígitos (ex.: 5511999999999). */
  readonly VITE_CONTACT_WHATSAPP?: string;
  readonly VITE_SOCIAL_INSTAGRAM?: string;
  readonly VITE_SOCIAL_FACEBOOK?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

import { site } from '@/config/site';

/**
 * Identifica o conteúdo fictício como demonstração (T73). Desligue com
 * `VITE_DEMO_CONTENT=false` quando o catálogo real estiver publicado.
 */
export default function DemoNotice() {
  if (!site.demoContent) return null;
  return (
    <section
      aria-label="Aviso de conteúdo de demonstração"
      className="on-dark border-b border-onDark/10 bg-night-800 px-4 py-2 text-center text-xs text-onDark sm:text-sm"
    >
      <p>
        <strong className="font-semibold text-crimson-400">Conteúdo de demonstração:</strong> pratos, imagens e
        preços são fictícios.
      </p>
    </section>
  );
}

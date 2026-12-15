/** Primeiro item focável da página: pula o cabeçalho (WCAG 2.4.1). */
export default function SkipLink() {
  return (
    <a
      href="#conteudo"
      onClick={(event) => {
        event.preventDefault();
        document.getElementById('conteudo')?.focus();
      }}
      className="sr-only rounded-full bg-crimson px-5 py-3 text-sm font-semibold text-paper focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50"
    >
      Ir para o conteúdo
    </a>
  );
}

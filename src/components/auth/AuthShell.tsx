import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { site } from '@/config/site';
import Logo from '@/components/ui/Logo';

type Props = {
  title: string;
  description?: string;
  children: ReactNode;
};

/** Moldura das telas de acesso: fundo escuro, marca e cartão claro. */
export default function AuthShell({ title, description, children }: Props) {
  return (
    <div className="on-dark flex min-h-dvh flex-col items-center justify-center bg-night px-4 py-10">
      <header>
        <Link to="/" aria-label={`${site.name} — voltar ao site`} className="rounded-md">
          <Logo tone="light" />
        </Link>
      </header>

      <main
        id="conteudo"
        className="on-light mt-8 w-full max-w-md rounded-2xl border-t-4 border-crimson bg-cream p-6 text-ink shadow-lift sm:p-8"
      >
        <h1 className="font-display text-2xl font-semibold">{title}</h1>
        {description && <p className="mt-1.5 text-sm text-muted">{description}</p>}
        <div className="mt-6">{children}</div>
      </main>

      <footer className="mt-6">
        <Link to="/" className="rounded-md px-2 py-1 text-sm text-onDarkMuted hover:text-onDark">
          ← Voltar ao site
        </Link>
      </footer>
    </div>
  );
}

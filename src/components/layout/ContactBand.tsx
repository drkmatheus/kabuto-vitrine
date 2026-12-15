import { ArrowRight } from 'lucide-react';
import { site } from '@/config/site';
import { buttonStyles } from '@/components/ui/buttonStyles';

/** Faixa "Tem alguma dúvida?". Só aparece quando há um contato configurado. */
export default function ContactBand() {
  if (!site.contactHref) return null;
  const external = site.contactHref.startsWith('https://');

  return (
    <section aria-labelledby="contato-titulo" className="on-dark border-y border-crimson/40 bg-night text-onDark">
      <div className="mx-auto flex max-w-page flex-col items-center gap-5 px-4 py-8 text-center sm:flex-row sm:justify-between sm:px-6 sm:text-left">
        <div>
          <h2 id="contato-titulo" className="font-display text-xl font-semibold">
            Tem alguma dúvida?
          </h2>
          <p className="mt-1 text-onDarkMuted">Entre em contato conosco.</p>
        </div>
        <a
          href={site.contactHref}
          className={buttonStyles('outline-accent')}
          {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        >
          Fale conosco
          {external && <span className="sr-only"> (abre em nova aba)</span>}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}

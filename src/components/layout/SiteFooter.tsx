import { Link } from 'react-router-dom';
import { Facebook, Instagram, MessageCircle } from 'lucide-react';
import { site, type SocialLink } from '@/config/site';
import Logo from '@/components/ui/Logo';

const icons: Record<SocialLink['id'], typeof Instagram> = {
  instagram: Instagram,
  facebook: Facebook,
  whatsapp: MessageCircle,
};

const link = 'rounded-md px-2 py-1 text-sm text-onDarkMuted transition-colors hover:text-onDark';

export default function SiteFooter() {
  return (
    <footer className="on-dark border-t-2 border-crimson bg-night text-onDark">
      <div className="mx-auto flex max-w-page flex-col items-center gap-6 px-4 py-8 sm:px-6 md:flex-row md:justify-between">
        <Link to="/" aria-label={`${site.name} — página inicial`} className="rounded-md">
          <Logo tone="light" />
        </Link>

        <nav aria-label="Rodapé" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <Link to="/" className={link}>
            Início
          </Link>
          <Link to="/cardapio" className={link}>
            Cardápio
          </Link>
          <Link to={{ pathname: '/', hash: '#sobre' }} className={link}>
            Sobre
          </Link>
        </nav>

        {site.socialLinks.length > 0 && (
          <ul className="flex items-center gap-2" aria-label="Redes sociais e contato">
            {site.socialLinks.map(({ id, label, href }) => {
              const Icon = icons[id];
              return (
                <li key={id}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${label} (abre em nova aba)`}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-onDark/20 text-onDark transition-colors hover:border-crimson-400 hover:text-crimson-400"
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <p className="border-t border-onDark/10 px-4 py-4 text-center text-xs text-onDarkMuted">
        © {new Date().getFullYear()} {site.name}. Todos os direitos reservados.
      </p>
    </footer>
  );
}

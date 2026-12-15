import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { site } from '@/config/site';
import Logo from '@/components/ui/Logo';
import { buttonStyles } from '@/components/ui/buttonStyles';

const linkBase = 'rounded-md px-3 py-2 text-sm font-medium transition-colors';
const linkIdle = 'text-onDarkMuted hover:text-onDark';
const linkActive = 'text-crimson-400';

export default function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const { pathname, hash } = useLocation();

  // Fecha o menu móvel ao navegar.
  useEffect(() => setMenuOpen(false), [pathname, hash]);

  // Esc fecha o menu e devolve o foco ao botão (WCAG 2.1.1).
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const links = (
    <>
      <NavLink to="/" end className={({ isActive }) => `${linkBase} ${isActive && !hash ? linkActive : linkIdle}`}>
        Início
      </NavLink>
      <NavLink to="/cardapio" className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkIdle}`}>
        Cardápio
      </NavLink>
      <Link to={{ pathname: '/', hash: '#sobre' }} className={`${linkBase} ${linkIdle}`}>
        Sobre
      </Link>
    </>
  );

  return (
    <header className="on-dark sticky top-0 z-40 border-b-2 border-crimson bg-night">
      <div className="mx-auto flex max-w-page items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link to="/" aria-label={`${site.name} — página inicial`} className="rounded-md">
          <Logo tone="light" />
        </Link>

        <nav aria-label="Principal" className="hidden items-center gap-1 md:flex">
          {links}
        </nav>

        <div className="flex items-center gap-2">
          <Link to="/login" className={`${buttonStyles('outline-accent', 'sm')} hidden md:inline-flex`}>
            Entrar
          </Link>
          <button
            ref={toggleRef}
            type="button"
            aria-expanded={menuOpen}
            aria-controls="menu-movel"
            aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
            onClick={() => setMenuOpen((open) => !open)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-onDark hover:bg-onDark/10 md:hidden"
          >
            {menuOpen ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav id="menu-movel" aria-label="Principal" className="border-t border-onDark/10 px-4 pb-4 pt-2 md:hidden">
          <div className="flex flex-col gap-1 [&>a]:min-h-11 [&>a]:content-center">{links}</div>
          <Link to="/login" className={`${buttonStyles('outline-accent')} mt-3 w-full`}>
            Entrar
          </Link>
        </nav>
      )}
    </header>
  );
}

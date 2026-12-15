import { Link } from 'react-router-dom';
import { site } from '@/config/site';
import { useAuth } from '@/lib/auth';
import Logo from '@/components/ui/Logo';

export default function AdminHeader() {
  const { user } = useAuth();
  const email = user?.email ?? 'conta administrativa';
  const initial = email.charAt(0).toUpperCase();

  return (
    <header className="on-dark border-b border-onDark/10 bg-night text-onDark">
      <div className="mx-auto flex max-w-[90rem] items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link to="/admin" aria-label={`${site.name} — painel administrativo`} className="rounded-md">
          <Logo tone="light" />
        </Link>

        <div className="flex items-center gap-4">
          <Link
            to="/"
            className="hidden min-h-11 items-center rounded-md px-2 text-sm text-onDarkMuted hover:text-onDark sm:inline-flex"
          >
            Ver site
          </Link>
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="grid h-9 w-9 place-items-center rounded-full bg-crimson text-sm font-bold text-paper"
            >
              {initial}
            </span>
            <span className="hidden max-w-[16rem] truncate text-sm sm:inline" title={email}>
              {email}
            </span>
            <span className="sr-only sm:hidden">Conectado como {email}</span>
          </div>
        </div>
      </div>
    </header>
  );
}

import { useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { LogOut, Package, Tag, Upload, type LucideIcon } from 'lucide-react';
import { useAdminCatalog } from '@/admin/AdminCatalogProvider';
import { useAuth } from '@/lib/auth';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

const item =
  'flex min-h-11 w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors';
const idle = 'text-ink hover:bg-line/60';
const active = 'bg-night text-onDark';

function NavItem({ to, end, icon: Icon, children }: { to: string; end?: boolean; icon: LucideIcon; children: ReactNode }) {
  return (
    <li>
      <NavLink to={to} end={end} className={({ isActive }) => `${item} ${isActive ? active : idle}`}>
        <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
        {children}
      </NavLink>
    </li>
  );
}

/** Menu lateral (em telas pequenas vira uma faixa acima do conteúdo). */
export default function AdminNav() {
  const { dirty, diff } = useAdminCatalog();
  const { signOut } = useAuth();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const pending = diff.created.length + diff.updated.length + diff.hidden.length + diff.revealed.length + diff.removed.length;

  return (
    <nav aria-label="Administração" className="border-b border-line bg-cream-100 md:w-64 md:shrink-0 md:border-b-0 md:border-r">
      <ul className="flex flex-wrap gap-2 p-3 md:flex-col md:gap-1 md:p-4">
        <NavItem to="/admin" end icon={Package}>
          Produtos
        </NavItem>
        <NavItem to="/admin/categorias" icon={Tag}>
          Categorias
        </NavItem>
        <NavItem to="/admin/publicacoes" icon={Upload}>
          Publicações
          {dirty && (
            <span className="ml-auto rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">
              {pending}
              <span className="sr-only"> alterações pendentes</span>
            </span>
          )}
        </NavItem>

        <li aria-hidden="true" className="hidden md:my-2 md:block md:border-t md:border-line" />

        <li>
          <button
            type="button"
            onClick={() => (dirty ? setConfirmLogout(true) : void signOut())}
            className={`${item} ${idle}`}
          >
            <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
            Sair
          </button>
        </li>
      </ul>

      <ConfirmDialog
        open={confirmLogout}
        title="Sair com alterações pendentes?"
        confirmLabel="Sair e descartar"
        tone="danger"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={() => {
          setConfirmLogout(false);
          void signOut();
        }}
      >
        Você tem alterações que ainda não foram publicadas. Se sair agora, elas serão perdidas.
      </ConfirmDialog>
    </nav>
  );
}

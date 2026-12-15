import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  UserPlus,
  CalendarDays,
  Flag,
  Layers,
  Palette,
  LogOut,
  Home,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth.js';
import { greetUser } from '../utils/greeting.js';
import { APP_NAME } from '../lib/brand.js';
import ThemeToggle from '../components/ThemeToggle.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';

const navItems = [
  { to: '/admin', label: 'Vue d\u2019ensemble', icon: LayoutDashboard, end: true },
  { to: '/admin/utilisateurs', label: 'Utilisateurs', icon: Users, end: false },
  { to: '/admin/inscription', label: 'Nouvel admin', icon: UserPlus, end: false },
  { to: '/admin/evenements', label: 'Evenements', icon: CalendarDays, end: false },
  { to: '/admin/signalements', label: 'Signalements', icon: Flag, end: false },
  { to: '/admin/categories', label: 'Categories', icon: Layers, end: false },
  { to: '/admin/templates', label: 'Templates', icon: Palette, end: false },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
      setConfirmingLogout(false);
      navigate('/');
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-celebra-cream md:flex-row">
      <aside className="hidden border-celebra-dark/10 bg-celebra-night text-white md:flex md:w-20 md:shrink-0 md:flex-col lg:w-64">
        <div className="flex items-center justify-between px-3 py-4 lg:px-4">
          <Link to="/admin" className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center font-heading text-lg font-bold text-celebra-gold">
            <span className="hidden break-words lg:inline">{APP_NAME} · Admin</span>
            <span className="lg:hidden">MC</span>
          </Link>
        </div>
        <nav className="flex flex-1 flex-col gap-1 px-2 pb-4 lg:px-3" aria-label="Navigation admin">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={label}
              className={({ isActive }) =>
                `flex min-h-[44px] items-center gap-2 rounded-lg px-3 py-2 text-sm lg:w-full ${
                  isActive
                    ? 'bg-celebra-gold/20 font-medium text-celebra-gold'
                    : 'text-white/85 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon size={18} className="shrink-0" />
              <span className="hidden break-words lg:inline">{label}</span>
            </NavLink>
          ))}
          <div className="mt-auto pt-2">
            <Link to="/" className="flex min-h-[44px] items-center gap-2 rounded-lg px-3 py-2 text-sm text-white/85 hover:bg-white/10 hover:text-white" title="Accueil">
              <Home size={18} className="shrink-0" />
              <span className="hidden break-words lg:inline">Accueil</span>
            </Link>
          </div>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-celebra-dark/10 bg-celebra-paper/95 backdrop-blur supports-[backdrop-filter]:bg-celebra-paper/90">
          <div className="flex min-h-[56px] items-center justify-between gap-2 px-3 py-2 sm:px-4">
            <div className="min-w-0 flex-1">
              <Link to="/admin" className="inline-flex min-h-[44px] items-center font-heading text-base font-bold text-celebra-gold md:hidden">
                {APP_NAME} · Admin
              </Link>
              <p className="hidden min-w-0 break-words text-sm text-celebra-dark/70 md:block">
                {greetUser(user, { withLastName: true })}
                <span className="ml-2 rounded-full bg-celebra-gold/10 px-2 py-0.5 text-xs font-medium text-celebra-gold">
                  Administrateur
                </span>
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <ThemeToggle />
              <button
                type="button"
                onClick={() => setConfirmingLogout(true)}
                className="btn-outline min-h-[44px] px-2 sm:px-3"
                aria-label="Déconnexion"
                title="Déconnexion"
              >
                <LogOut size={16} />
                <span className="hidden sm:inline">Déconnexion</span>
              </button>
            </div>
          </div>
          <p className="break-words px-3 pb-2 text-sm text-celebra-dark/70 md:hidden">
            {greetUser(user, { withLastName: true })}
          </p>
        </header>
        <main className="flex-1 p-3 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:p-4 md:pb-6 lg:p-6">
          <Outlet />
        </main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-celebra-dark/10 bg-celebra-night pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="Navigation admin"
      >
        <div className="mx-auto flex max-w-2xl items-stretch overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {navItems.slice(0, 5).map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex min-h-[56px] min-w-[64px] flex-1 flex-col items-center justify-center gap-1 px-1 py-2 text-sm font-medium leading-tight ${
                  isActive ? 'text-celebra-gold' : 'text-white/75'
                }`
              }
            >
              <Icon size={20} className="shrink-0" />
              <span className="max-w-full break-words px-0.5 text-center">{label.split(' ')[0]}</span>
            </NavLink>
          ))}
          <Link to="/" className="flex min-h-[56px] min-w-[64px] flex-1 flex-col items-center justify-center gap-1 px-1 py-2 text-sm font-medium leading-tight text-white/75">
            <Home size={20} className="shrink-0" />
            <span className="max-w-full break-words px-0.5 text-center">Accueil</span>
          </Link>
        </div>
      </nav>

      <ConfirmDialog
        open={confirmingLogout}
        title="Se deconnecter ?"
        message="Voulez-vous vraiment vous deconnecter ?"
        confirmLabel="Oui, me deconnecter"
        cancelLabel="Non, rester connecte"
        busy={loggingOut}
        onConfirm={handleLogout}
        onCancel={() => setConfirmingLogout(false)}
      />
    </div>
  );
}

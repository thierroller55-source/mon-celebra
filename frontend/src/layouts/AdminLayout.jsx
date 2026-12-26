import { useCallback, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  UserPlus,
  CalendarDays,
  Images,
  Flag,
  Layers,
  Palette,
  LogOut,
  Home,
  Menu as MenuIcon,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth.js';
import { greetUser } from '../utils/greeting.js';
import { APP_NAME } from '../lib/brand.js';
import { useLocalePath } from '../context/LocaleContext.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import AdminMobileMenu from '../components/AdminMobileMenu.jsx';
import BrandLogo from '../components/brand/BrandLogo.jsx';

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const lp = useLocalePath();
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef(null);

  const openMenu = useCallback(() => setMenuOpen(true), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const confirmLogout = useCallback(() => {
    setMenuOpen(false);
    setConfirmingLogout(true);
  }, []);

  const navItems = [
    { to: lp('/admin'), label: 'Vue d\u2019ensemble', icon: LayoutDashboard, end: true },
    { to: lp('/admin/utilisateurs'), label: 'Utilisateurs', icon: Users, end: false },
    { to: lp('/admin/inscription'), label: 'Nouvel admin', icon: UserPlus, end: false },
    { to: lp('/admin/evenements'), label: 'Evenements', icon: CalendarDays, end: false },
    { to: lp('/admin/albums'), label: 'Albums photo', icon: Images, end: false },
    { to: lp('/admin/signalements'), label: 'Signalements', icon: Flag, end: false },
    { to: lp('/admin/categories'), label: 'Categories', icon: Layers, end: false },
    { to: lp('/admin/templates'), label: 'Templates', icon: Palette, end: false },
  ];

  const mobileItems = [
    ...navItems,
    { to: lp('/'), label: 'Accueil', icon: Home, end: true },
  ];

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
      setConfirmingLogout(false);
      navigate(lp('/'));
    }
  };

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <aside className="hidden border-r border-line bg-glass backdrop-blur-card md:flex md:w-20 md:shrink-0 md:flex-col lg:w-64">
        <div className="flex items-center justify-between px-3 py-4 lg:px-4">
          <Link to={lp('/admin')} className="inline-flex min-h-[44px] min-w-0 items-center justify-center lg:w-full lg:justify-start" aria-label={`${APP_NAME} Admin`}>
            <BrandLogo variant="mark" className="block h-10 w-auto max-w-full object-contain lg:hidden" sizes="72px" />
            <BrandLogo className="hidden h-12 w-auto max-w-full object-contain lg:block" sizes="280px" />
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
                `flex min-h-[44px] items-center gap-2 rounded-2xl px-3 py-2 text-sm lg:w-full ${
                  isActive
                    ? 'bg-gold/15 font-semibold text-gold'
                    : 'text-muted hover:bg-surface/70 hover:text-ink'
                }`
              }
            >
              <Icon size={18} className="shrink-0" />
              <span className="hidden break-words lg:inline">{label}</span>
            </NavLink>
          ))}
          <div className="mt-auto pt-2">
            <Link to={lp("/")} className="flex min-h-[44px] items-center gap-2 rounded-2xl px-3 py-2 text-sm text-muted hover:bg-surface/70 hover:text-ink" title="Accueil">
              <Home size={18} className="shrink-0" />
              <span className="hidden break-words lg:inline">Accueil</span>
            </Link>
          </div>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-[env(safe-area-inset-top)] z-30 border-b border-line bg-glass backdrop-blur-card">
          <div className="flex min-h-[56px] items-center justify-between gap-2 px-3 py-2 sm:px-4">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <button
                ref={menuButtonRef}
                type="button"
                onClick={openMenu}
                aria-label="Ouvrir le menu"
                aria-haspopup="dialog"
                aria-expanded={menuOpen}
                aria-controls="admin-mobile-menu"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-pill border border-line bg-glass text-ink md:hidden"
              >
                <MenuIcon size={20} aria-hidden="true" />
              </button>
              <Link to={lp('/admin')} className="inline-flex min-h-[44px] min-w-0 max-w-[calc(100%-0.5rem)] shrink items-center md:hidden" aria-label={`${APP_NAME} Admin`}>
                <BrandLogo
                  priority
                  className="block h-auto max-h-[40px] w-auto max-w-full object-contain sm:max-h-[44px]"
                  sizes="(max-width: 639px) 180px, 260px"
                />
              </Link>
              <p className="hidden min-w-0 break-words text-sm text-muted md:block">
                {greetUser(user, { withLastName: true })}
                <span className="ml-2 rounded-full border border-gold/30 bg-gold/10 px-2 py-0.5 font-ui text-label font-semibold text-gold">
                  Administrateur
                </span>
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <ThemeToggle />
              <button
                type="button"
                onClick={() => setConfirmingLogout(true)}
                className="btn-outline hidden min-h-[44px] px-3 sm:inline-flex"
                aria-label="Déconnexion"
                title="Déconnexion"
              >
                <LogOut size={16} />
                <span className="hidden sm:inline">Déconnexion</span>
              </button>
            </div>
          </div>
          <p className="break-words px-3 pb-2 text-sm text-muted md:hidden">
            {greetUser(user, { withLastName: true })}
          </p>
        </header>
        <main className="flex-1 px-3 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-3 sm:px-4 sm:pt-4 md:pb-10 lg:px-6 lg:pt-6">
          <Outlet />
        </main>
      </div>

      <AdminMobileMenu
        open={menuOpen}
        onClose={closeMenu}
        onLogout={confirmLogout}
        items={mobileItems}
        user={user}
        triggerRef={menuButtonRef}
      />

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

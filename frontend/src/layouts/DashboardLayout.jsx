import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LayoutDashboard, Plus, LogOut, Home, ShieldCheck, User, CreditCard } from 'lucide-react';
import { useAuth } from '../hooks/useAuth.js';
import { useLocalePath } from '../context/LocaleContext.jsx';
import NotificationBell from '../components/notifications/NotificationBell.jsx';
import LanguageSwitcher from '../components/i18n/LanguageSwitcher.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const lp = useLocalePath();
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const navItems = [
    { to: lp('/dashboard'), label: t('dashboard.title'), icon: LayoutDashboard, end: true },
    { to: lp('/dashboard/creer'), label: t('common.createEvent'), icon: Plus, end: false },
    { to: lp('/dashboard/compte'), label: t('dashboard.account'), icon: User, end: false },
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

  const sideNavClass = ({ isActive }) =>
    `flex min-h-[44px] items-center gap-2 rounded-2xl px-3 py-2 text-sm lg:w-full ${
      isActive
        ? 'bg-gold/15 font-semibold text-gold'
        : 'text-muted hover:bg-surface/70 hover:text-ink'
    }`;

  const bottomNavClass = ({ isActive }) =>
    `flex min-h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 py-2 text-sm font-medium leading-tight ${
      isActive ? 'text-gold' : 'text-muted'
    }`;

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <aside className="hidden border-r border-line bg-glass backdrop-blur-card md:flex md:w-20 md:shrink-0 md:flex-col lg:w-64">
        <div className="flex items-center justify-between px-3 py-4 lg:px-4">
          <Link to={lp('/')} className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center font-heading text-lg font-bold text-gold">
            <span className="hidden break-words lg:inline">{t('common.appName')}</span>
            <span className="lg:hidden">MC</span>
          </Link>
        </div>
        <nav className="flex flex-1 flex-col gap-1 px-2 pb-4 lg:px-3" aria-label={t('common.dashboard')}>
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={sideNavClass} title={label}>
              <Icon size={18} className="shrink-0" />
              <span className="hidden break-words lg:inline">{label}</span>
            </NavLink>
          ))}
          {user?.role === 'admin' && (
            <NavLink to={lp('/admin')} className={sideNavClass} title={t('common.admin')}>
              <ShieldCheck size={18} className="shrink-0" />
              <span className="hidden break-words lg:inline">{t('common.admin')}</span>
            </NavLink>
          )}
          <NavLink to={lp('/tarifs')} className={sideNavClass} title="Tarifs">
            <CreditCard size={18} className="shrink-0" />
            <span className="hidden break-words lg:inline">Tarifs</span>
          </NavLink>
          <div className="mt-auto pt-2">
            <Link to={lp('/')} className={sideNavClass({ isActive: false })} title={t('common.home')}>
              <Home size={18} className="shrink-0" />
              <span className="hidden break-words lg:inline">{t('common.home')}</span>
            </Link>
          </div>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-[env(safe-area-inset-top)] z-30 border-b border-line bg-glass backdrop-blur-card">
          <div className="flex min-h-[56px] items-center justify-between gap-1 px-2 py-2 sm:gap-2 sm:px-4">
            <div className="flex min-w-0 items-center gap-2">
              <Link to={lp('/')} className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center font-heading text-base font-bold text-gold md:hidden">
                <span className="break-words">{t('common.appName')}</span>
              </Link>
              <p className="hidden min-w-0 break-words text-sm text-muted md:block">
                {user?.firstName
                  ? t('dashboard.greeting', { name: user.firstName })
                  : t('dashboard.greetingGuest')}{' '}
                &#128075;
              </p>
            </div>
            <div className="flex min-w-0 shrink-0 items-center justify-end gap-1 sm:gap-2">
              <NotificationBell />
              <LanguageSwitcher />
              <ThemeToggle />
              <button
                type="button"
                onClick={() => setConfirmingLogout(true)}
                className="btn-outline min-h-[44px] px-2 text-danger sm:px-3"
                aria-label={t('common.logout')}
                title={t('common.logout')}
              >
                <LogOut size={16} />
                <span className="hidden sm:inline">{t('common.logout')}</span>
              </button>
            </div>
          </div>
          <p className="break-words px-3 pb-2 text-sm text-muted md:hidden">
            {user?.firstName
              ? t('dashboard.greeting', { name: user.firstName })
              : t('dashboard.greetingGuest')}{' '}
            &#128075;
          </p>
        </header>

        <main className="flex-1 px-3 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-3 sm:px-4 sm:pt-4 md:pb-6 lg:px-6 lg:pt-6">
          <Outlet />
        </main>
      </div>

      <nav
        className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 rounded-card border border-line bg-glass shadow-glass backdrop-blur-card md:hidden"
        aria-label={t('common.dashboard')}
      >
        <div className="mx-auto flex max-w-lg items-stretch px-1">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={bottomNavClass}>
              <Icon size={20} className="shrink-0" />
              <span className="max-w-full break-words px-1 text-center">{label}</span>
            </NavLink>
          ))}
          {user?.role === 'admin' && (
            <NavLink to={lp('/admin')} className={bottomNavClass}>
              <ShieldCheck size={20} className="shrink-0" />
              <span className="max-w-full break-words px-1 text-center">{t('common.admin')}</span>
            </NavLink>
          )}
        </div>
      </nav>

      <ConfirmDialog
        open={confirmingLogout}
        title={t('common.logoutConfirmTitle')}
        message={t('common.logoutConfirmText')}
        confirmLabel={t('common.logoutConfirmYes')}
        cancelLabel={t('common.logoutConfirmNo')}
        busy={loggingOut}
        onConfirm={handleLogout}
        onCancel={() => setConfirmingLogout(false)}
      />
    </div>
  );
}

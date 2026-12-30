import { useCallback, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CreditCard, Globe, Home, Images, LayoutDashboard, LogOut, Menu as MenuIcon, Monitor, Moon, Plus, Share2, ShieldCheck, Sun, Trash2, User } from 'lucide-react';
import { useAuth } from '../hooks/useAuth.js';
import { useLocale, useLocalePath } from '../context/LocaleContext.jsx';
import { LANGUAGE_NAMES } from '../i18n/config.js';
import { useTheme } from '../context/ThemeContext.jsx';
import { useShareSite } from '../context/ShareSiteContext.jsx';
import NotificationBell from '../components/notifications/NotificationBell.jsx';
import LanguageSwitcher from '../components/i18n/LanguageSwitcher.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import MobileDrawer from '../components/MobileDrawer.jsx';
import BrandLogo from '../components/brand/BrandLogo.jsx';
import { buildContactMessage, buildWhatsAppUrl } from '../lib/whatsapp.js';

const WHATSAPP_CONTACT_URL = buildWhatsAppUrl(buildContactMessage());

function WhatsAppIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const lp = useLocalePath();
  const { locale, setLocale, locales } = useLocale();
  const { setTheme } = useTheme();
  const { share } = useShareSite();
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef(null);

  const openMenu = useCallback(() => setMenuOpen(true), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  const navItems = [
    { to: lp('/dashboard'), label: t('dashboard.title'), icon: LayoutDashboard, end: true },
    { to: lp('/dashboard/creer'), label: t('common.createEvent'), icon: Plus, end: false },
    { to: lp('/dashboard/albums'), label: 'Album', icon: Images, end: false },
    { to: lp('/dashboard/corbeille'), label: t('trash.title'), icon: Trash2, end: false },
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

  const mobileNavItems = [
    { key: 'home', to: lp('/'), label: t('common.home'), icon: Home, end: true },
    ...navItems.map((item) => ({ ...item, key: item.to })),
    ...(user?.role === 'admin' ? [{ key: 'admin', to: lp('/admin'), label: t('common.admin'), icon: ShieldCheck, end: false }] : []),
    { key: 'tarifs', to: lp('/tarifs'), label: 'Tarifs', icon: CreditCard, end: false },
    { key: 'whatsapp', href: WHATSAPP_CONTACT_URL, label: 'WhatsApp', icon: WhatsAppIcon, external: true, target: '_blank', rel: 'noopener noreferrer' },
  ];

  const sideNavClass = ({ isActive }) =>
    `flex min-h-[44px] items-center gap-2 rounded-2xl px-3 py-2 text-sm lg:w-full ${
      isActive
        ? 'bg-gold/15 font-semibold text-gold'
        : 'text-muted hover:bg-surface/70 hover:text-ink'
    }`;

  const mobileProfile = {
    name: [user?.firstName, user?.lastName].filter(Boolean).join(' ') || t('dashboard.greetingGuest'),
    description: user?.email || '',
  };

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <aside className="hidden border-r border-line bg-glass backdrop-blur-card md:flex md:w-20 md:shrink-0 md:flex-col lg:w-64">
        <div className="flex items-center justify-between px-3 py-4 lg:px-4">
          <Link to={lp('/')} className="inline-flex min-h-[44px] min-w-0 items-center justify-center lg:justify-start" aria-label={t('common.appName')}>
            <BrandLogo variant="mark" className="block h-10 w-auto max-w-full object-contain lg:hidden" sizes="72px" />
            <BrandLogo className="hidden h-12 w-auto max-w-full object-contain lg:block" sizes="280px" />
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
              <Link to={lp('/')} className="inline-flex min-h-[44px] min-w-0 max-w-[calc(100%-0.5rem)] shrink items-center md:hidden" aria-label={t('common.appName')}>
                <BrandLogo
                  priority
                  className="block h-auto max-h-[40px] w-auto max-w-full object-contain sm:max-h-[44px]"
                  sizes="(max-width: 639px) 180px, 260px"
                />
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
              <div className="hidden items-center gap-1 sm:gap-2 md:flex">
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
              <button
                ref={menuButtonRef}
                type="button"
                onClick={openMenu}
                aria-label="Ouvrir le menu"
                aria-haspopup="dialog"
                aria-expanded={menuOpen}
                aria-controls="mobile-main-menu"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-pill border border-line bg-glass text-ink md:hidden"
              >
                <MenuIcon size={20} aria-hidden="true" />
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

        <main className="flex-1 px-3 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-3 sm:px-4 sm:pt-4 md:pb-10 lg:px-6 lg:pt-6">
          <Outlet />
        </main>
      </div>

      <MobileDrawer
        open={menuOpen}
        onClose={closeMenu}
        triggerRef={menuButtonRef}
        label={t('common.dashboard')}
        title={t('common.appName')}
        subtitle="Menu"
        profile={mobileProfile}
        navItems={mobileNavItems}
        actionItems={[
          { key: 'share-app', testId: 'share-app-menu', label: t('shareSite.menu'), icon: Share2, onSelect: share },
          { key: 'theme-light', label: t('common.themeLight'), icon: Sun, onSelect: () => setTheme('light') },
          { key: 'theme-dark', label: t('common.themeDark'), icon: Moon, onSelect: () => setTheme('dark') },
          { key: 'theme-system', label: t('common.themeSystem'), icon: Monitor, onSelect: () => setTheme('system') },
          { key: 'logout', label: t('common.logout'), icon: LogOut, danger: true, onSelect: () => setConfirmingLogout(true) },
        ]}
        languages={{
          icon: Globe,
          label: t('common.chooseLanguage'),
          options: locales.map((code) => ({
            code,
            label: LANGUAGE_NAMES[code],
            selected: locale === code,
          })),
          onSelect: setLocale,
        }}
      />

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

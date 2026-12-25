import { useCallback, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CreditCard, Globe, Home, LogIn, LogOut, Menu as MenuIcon, Monitor, Moon, PlusCircle, Share2, Sun, User } from 'lucide-react';
import { useAuth } from '../hooks/useAuth.js';
import { useLocalePath, useLocale } from '../context/LocaleContext.jsx';
import { useShareSite } from '../context/ShareSiteContext.jsx';
import { LANGUAGE_NAMES } from '../i18n/config.js';
import { useTheme } from '../context/ThemeContext.jsx';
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

const secondaryNavClass = ({ isActive }) =>
  `btn-outline min-h-[44px] px-3 ${isActive ? 'border-gold bg-gold/10 text-gold' : ''}`;

const primaryNavClass = ({ isActive }) =>
  `btn-primary min-h-[44px] px-3 ${isActive ? 'ring-2 ring-gold ring-offset-2 ring-offset-background' : ''}`;

export default function PublicLayout() {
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

  const navItems = [
    { key: 'home', to: lp('/'), label: t('common.home'), icon: Home, end: true },
    { key: 'tarifs', to: lp('/tarifs'), label: 'Tarifs', icon: CreditCard, end: false },
    { key: 'create', to: lp(user ? '/dashboard/creer' : '/connexion'), label: t('common.createEvent'), icon: PlusCircle, end: false },
    ...(user
      ? [{ key: 'space', to: lp('/dashboard'), label: t('common.mySpace'), icon: User, end: false }]
      : [{ key: 'login', to: lp('/connexion'), label: t('common.login'), icon: LogIn, end: false }]),
    { key: 'whatsapp', href: WHATSAPP_CONTACT_URL, label: 'WhatsApp', icon: WhatsAppIcon, external: true, target: '_blank', rel: 'noopener noreferrer' },
  ];

  const actionItems = [
    { key: 'share-app', testId: 'share-app-menu', label: t('shareSite.menu'), icon: Share2, onSelect: share },
    { key: 'theme-light', label: t('common.themeLight'), icon: Sun, onSelect: () => setTheme('light') },
    { key: 'theme-dark', label: t('common.themeDark'), icon: Moon, onSelect: () => setTheme('dark') },
    { key: 'theme-system', label: t('common.themeSystem'), icon: Monitor, onSelect: () => setTheme('system') },
    ...(user ? [{ key: 'logout', label: t('common.logout'), icon: LogOut, danger: true, onSelect: () => setConfirmingLogout(true) }] : []),
  ];

  const profile = user
    ? {
        name: [user.firstName, user.lastName].filter(Boolean).join(' ') || t('common.mySpace'),
        description: user.email || '',
      }
    : null;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-[env(safe-area-inset-top)] z-40 border-b border-line bg-glass backdrop-blur-card">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-3 py-2 sm:px-4 sm:py-3">
          <Link to={lp('/')} className="inline-flex min-h-[44px] min-w-0 max-w-[calc(100%-3.5rem)] shrink items-center overflow-visible sm:max-w-[280px] md:max-w-[340px]" aria-label={t('common.appName')}>
            <BrandLogo
              responsive
              priority
              className="w-auto max-w-full object-contain"
              fullClassName="h-10 w-auto sm:h-12 md:h-14"
              markClassName="h-9 w-auto max-w-[140px]"
              sizes="(max-width: 639px) 140px, 320px"
            />
          </Link>

          <nav className="hidden min-w-0 items-center justify-end gap-2 md:flex" aria-label={t('common.dashboard')}>
            <NavLink to={lp('/tarifs')} className={secondaryNavClass}>
              Tarifs
            </NavLink>
            {user ? (
              <>
                <NavLink to={lp('/dashboard')} className={primaryNavClass}>
                  <span className="hidden sm:inline">{t('common.mySpace')}</span>
                  <span className="sm:hidden">Espace</span>
                </NavLink>
                <button
                  type="button"
                  className="btn-outline min-h-[44px] px-2 sm:px-3"
                  onClick={() => setConfirmingLogout(true)}
                  aria-label={t('common.logout')}
                  title={t('common.logout')}
                >
                  <LogOut size={16} />
                  <span className="hidden sm:inline">{t('common.logout')}</span>
                </button>
              </>
            ) : (
              <NavLink to={lp('/connexion')} className={primaryNavClass}>
                {t('common.login')}
              </NavLink>
            )}
            <a
              href={WHATSAPP_CONTACT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-pill border border-line bg-glass text-success hover:bg-success/10"
              aria-label="Contacter sur WhatsApp"
              title="Contacter sur WhatsApp"
            >
              <WhatsAppIcon size={20} />
            </a>
            <LanguageSwitcher className="shrink-0" />
            <ThemeToggle className="shrink-0" />
          </nav>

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
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-line bg-glass pb-28 pt-6 text-center text-sm text-muted backdrop-blur-card">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 px-4 sm:flex-row sm:justify-between">
          <div className="flex flex-col items-center gap-3 sm:items-start">
            <BrandLogo className="h-14 w-auto sm:h-16" sizes="220px" />
            <p>&copy; {new Date().getFullYear()} {t('common.appName')} — {t('common.footerTagline')}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href={WHATSAPP_CONTACT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-gold hover:underline"
              aria-label="Contacter via WhatsApp"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
              </svg>
              Contacter sur WhatsApp
            </a>
          </div>
        </div>
      </footer>

      <MobileDrawer
        open={menuOpen}
        onClose={closeMenu}
        triggerRef={menuButtonRef}
        label={t('common.dashboard')}
        title={t('common.appName')}
        subtitle="Menu"
        profile={profile}
        navItems={navItems}
        actionItems={actionItems}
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

import { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../hooks/useAuth.js';
import { useLocalePath } from '../context/LocaleContext.jsx';
import LanguageSwitcher from '../components/i18n/LanguageSwitcher.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { buildContactMessage, buildWhatsAppUrl } from '../lib/whatsapp.js';

const WHATSAPP_CONTACT_URL = buildWhatsAppUrl(buildContactMessage());

export default function PublicLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const lp = useLocalePath();
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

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
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-celebra-dark/10 bg-celebra-paper/95 backdrop-blur supports-[backdrop-filter]:bg-celebra-paper/90">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2 sm:flex-nowrap sm:px-4 sm:py-3">
          <Link to={lp('/')} className="inline-flex min-h-[44px] min-w-0 shrink-0 items-center font-heading text-lg font-bold text-celebra-gold">
            <span className="break-words">{t('common.appName')}</span>
          </Link>

          <nav className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 sm:gap-2" aria-label={t('common.dashboard')}>
            <Link to={lp('/tarifs')} className="btn-outline hidden min-h-[44px] px-3 md:inline-flex">
              Tarifs
            </Link>
            {user ? (
              <>
                <Link to={lp('/dashboard')} className="btn-primary min-h-[44px] px-3">
                  <span className="hidden sm:inline">{t('common.mySpace')}</span>
                  <span className="sm:hidden">Espace</span>
                </Link>
                <button
                  type="button"
                  className="btn-outline hidden min-h-[44px] px-3 md:inline-flex"
                  onClick={() => setConfirmingLogout(true)}
                >
                  {t('common.logout')}
                </button>
              </>
            ) : (
              <>
                <Link to={lp('/dashboard')} className="btn-primary min-h-[44px] px-3">
                  <span className="hidden sm:inline">{t('common.createEvent')}</span>
                  <span className="sm:hidden">Créer</span>
                </Link>
                <Link to={lp('/connexion')} className="btn-outline min-h-[44px] px-3">
                  {t('common.login')}
                </Link>
              </>
            )}
            <a
              href={WHATSAPP_CONTACT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-celebra-dark/10 text-green-600 hover:bg-celebra-gold/10"
              aria-label="Contacter sur WhatsApp"
              title="Contacter sur WhatsApp"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
              </svg>
            </a>
            <LanguageSwitcher className="shrink-0" />
            <ThemeToggle className="shrink-0" />
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-celebra-dark/10 bg-celebra-paper py-6 text-center text-sm text-celebra-dark/75">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-3 px-4 sm:flex-row sm:justify-between">
          <div className="flex items-center gap-3">
            <p>&copy; {new Date().getFullYear()} {t('common.appName')} — {t('common.footerTagline')}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link to={lp('/tarifs')} className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-celebra-dark/80 hover:text-celebra-gold hover:underline md:hidden">
              Tarifs
            </Link>
            <a
              href={WHATSAPP_CONTACT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-celebra-gold hover:underline"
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

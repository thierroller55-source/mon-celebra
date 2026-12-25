import { useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LogOut, Share2, X } from 'lucide-react';
import { useShareSite } from '../context/ShareSiteContext.jsx';
import BrandLogo from './brand/BrandLogo.jsx';

export default function AdminMobileMenu({
  open,
  onClose,
  onLogout,
  items,
  user,
  triggerRef,
}) {
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  const location = useLocation();
  const { t } = useTranslation();
  const { share } = useShareSite();

  useEffect(() => {
    onClose();
  }, [location.pathname, onClose]);

  useEffect(() => {
    if (!open) return undefined;

    const previousOverflow = document.body.style.overflow;
    const trigger = triggerRef?.current;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = panelRef.current?.querySelectorAll(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      trigger?.focus();
    };
  }, [open, onClose, triggerRef]);

  const localePrefix = /^\/(?:fr|en|wo)(?=\/|$)/.exec(location.pathname)?.[0] ?? '';
  const resolveTo = (to) =>
    localePrefix ? to : to.replace(/^\/(?:fr|en|wo)(?=\/|$)/, '');

  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ');
  const initials = [user?.firstName, user?.lastName]
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className={`fixed inset-0 md:hidden ${open ? 'z-[70]' : 'pointer-events-none z-40'}`}
      aria-hidden={!open}
      inert={open ? undefined : ''}
    >
      <div
        className={`absolute inset-0 bg-overlay transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        id="admin-mobile-menu"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation admin"
        className={`absolute inset-y-0 left-0 flex w-[min(86vw,20rem)] max-w-full flex-col border-r border-line bg-surface shadow-glass transition-transform duration-300 ease-out ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-start justify-between gap-2 border-b border-line px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
          <div className="min-w-0 flex-1">
            <BrandLogo className="block h-auto max-h-12 w-auto max-w-[180px] object-contain" sizes="180px" />
            <p className="mt-1 break-words font-ui text-label text-muted">Admin · Menu de navigation</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Fermer le menu"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-pill border border-line bg-glass text-ink"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="mx-4 mt-4 rounded-card border border-line bg-glass p-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold/15 font-heading text-lg font-bold text-gold">
              {initials || 'A'}
            </span>
            <div className="min-w-0 flex-1">
              <p className="break-words font-semibold text-ink">{fullName || 'Administrateur'}</p>
              <p className="break-words font-ui text-label text-muted">{user?.email || ''}</p>
              <span className="mt-1 inline-block rounded-full border border-gold/30 bg-gold/10 px-2 py-0.5 font-ui text-label font-semibold text-gold">
                Administrateur
              </span>
            </div>
          </div>
        </div>

        <nav
          className="mt-4 flex-1 space-y-1 overflow-y-auto px-3 pb-4"
          aria-label="Navigation admin mobile"
        >
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={resolveTo(to)}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex min-h-[48px] items-center gap-3 rounded-2xl border-l-2 px-3 py-2 text-sm transition-colors ${
                  isActive
                    ? 'border-gold bg-gold/15 font-semibold text-gold'
                    : 'border-transparent text-muted hover:bg-glass hover:text-ink'
                }`
              }
            >
              <Icon size={20} className="shrink-0" aria-hidden="true" />
              <span className="break-words">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="space-y-2 border-t border-line px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">
          <button
            type="button"
            data-testid="share-app-menu"
            onClick={() => {
              onClose();
              share();
            }}
            className="btn-primary w-full justify-center px-3"
          >
            <Share2 size={18} aria-hidden="true" />
            {t('shareSite.menu')}
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="btn-outline w-full justify-center px-3 text-danger"
          >
            <LogOut size={18} aria-hidden="true" />
            Déconnexion
          </button>
        </div>
      </div>
    </div>
  );
}

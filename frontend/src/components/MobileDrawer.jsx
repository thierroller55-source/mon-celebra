import { useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import BrandLogo from './brand/BrandLogo.jsx';

function linkClass(isActive) {
  return `flex min-h-[48px] w-full items-center gap-3 rounded-2xl border-l-2 px-3 py-2 text-sm transition-colors ${
    isActive
      ? 'border-gold bg-gold/15 font-semibold text-gold'
      : 'border-transparent text-muted hover:bg-glass hover:text-ink'
  }`;
}

function actionClass(danger) {
  return `flex min-h-[48px] w-full items-center gap-3 rounded-2xl border-l-2 border-transparent px-3 py-2 text-sm transition-colors hover:bg-glass ${
    danger ? 'text-danger' : 'text-muted hover:text-ink'
  }`;
}

export default function MobileDrawer({
  open,
  onClose,
  triggerRef,
  label,
  title: _title,
  subtitle,
  profile,
  navItems = [],
  actionItems = [],
  languages,
}) {
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  const location = useLocation();

  useEffect(() => {
    onClose();
  }, [location.pathname, location.search, onClose]);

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

  const initials = (profile?.initials || profile?.name || '')
    .split(/\s+/)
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
        id="mobile-main-menu"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`absolute inset-y-0 right-0 flex w-[min(86vw,20rem)] max-w-full flex-col border-l border-line bg-surface shadow-glass transition-transform duration-300 ease-out ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-start justify-between gap-2 border-b border-line px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
          <div className="min-w-0 flex-1">
            <BrandLogo className="block h-auto max-h-12 w-auto max-w-[180px] object-contain" sizes="180px" />
            {subtitle ? <p className="mt-1 break-words font-ui text-label text-muted">{subtitle}</p> : null}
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

        {profile ? (
          <div className="mx-4 mt-4 rounded-card border border-line bg-glass p-4">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold/15 font-heading text-lg font-bold text-gold">
                {initials || 'C'}
              </span>
              <div className="min-w-0 flex-1">
                <p className="break-words font-semibold text-ink">{profile.name}</p>
                {profile.description ? (
                  <p className="break-words font-ui text-label text-muted">{profile.description}</p>
                ) : null}
                {profile.badge ? (
                  <span className="mt-1 inline-block rounded-full border border-gold/30 bg-gold/10 px-2 py-0.5 font-ui text-label font-semibold text-gold">
                    {profile.badge}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        <div className="mt-4 flex-1 space-y-4 overflow-y-auto px-3 pb-4">
          <nav className="space-y-1" aria-label={label}>
            {navItems.map((item) => {
              const Icon = item.icon;
              if (item.external) {
                return (
                  <a
                    key={item.key || item.href}
                    href={item.href}
                    target={item.target}
                    rel={item.rel}
                    onClick={onClose}
                    className={actionClass(false)}
                  >
                    {Icon ? <Icon size={20} className="shrink-0" aria-hidden="true" /> : null}
                    <span className="break-words">{item.label}</span>
                  </a>
                );
              }
              return (
                <NavLink
                  key={item.key || item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onClose}
                  className={({ isActive }) => linkClass(isActive)}
                >
                  {Icon ? <Icon size={20} className="shrink-0" aria-hidden="true" /> : null}
                  <span className="break-words">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {actionItems.length > 0 ? (
            <div className="space-y-1 border-t border-line pt-3">
              {actionItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key || item.label}
                    type="button"
                    data-testid={item.testId}
                    onClick={() => {
                      onClose();
                      item.onSelect?.();
                    }}
                    className={actionClass(item.danger)}
                  >
                    {Icon ? <Icon size={20} className="shrink-0" aria-hidden="true" /> : null}
                    <span className="break-words">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {languages ? (
            <div className="border-t border-line pt-3">
              <p className="mb-2 flex items-center gap-2 px-3 font-ui text-label font-semibold text-muted">
                {languages.icon ? <languages.icon size={16} aria-hidden="true" /> : null}
                <span>{languages.label}</span>
              </p>
              <div className="space-y-1">
                {languages.options.map((option) => (
                  <button
                    key={option.code}
                    type="button"
                    onClick={() => {
                      onClose();
                      languages.onSelect(option.code);
                    }}
                    className={`flex min-h-[44px] w-full items-center gap-3 rounded-2xl px-3 text-left text-sm transition-colors ${
                      option.selected ? 'bg-gold/15 font-semibold text-gold' : 'text-ink hover:bg-glass'
                    }`}
                  >
                    <span className="flex-1">{option.label}</span>
                    {option.selected ? <Check size={18} aria-hidden="true" className="shrink-0" /> : null}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

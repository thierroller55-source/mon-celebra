import { useEffect, useId, useRef, useState } from 'react';
import { Check } from 'lucide-react';

export default function Menu({ trigger, label, items, align = 'right', buttonClassName = '', className = '' }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };

    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((current) => !current)}
        className={buttonClassName}
      >
        {trigger}
      </button>

      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label={label}
          className={`absolute z-40 mt-2 min-w-[190px] rounded-card border border-line bg-surface p-2 shadow-glass ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          {items.map((item) => {
            const hasSelection = typeof item.selected === 'boolean';
            const Icon = item.icon;

            return (
              <button
                key={item.id || item.label}
                type="button"
                role={hasSelection ? 'menuitemradio' : 'menuitem'}
                aria-checked={hasSelection ? item.selected : undefined}
                disabled={item.disabled}
                onClick={() => {
                  item.onSelect?.();
                  setOpen(false);
                  buttonRef.current?.focus();
                }}
                className={`flex min-h-[44px] w-full items-center gap-3 rounded-2xl px-3 text-left font-ui text-label font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  item.selected ? 'bg-gold/15 text-gold' : 'text-ink hover:bg-surface'
                }`}
              >
                {Icon ? <Icon size={18} aria-hidden="true" className="shrink-0" /> : null}
                <span className="flex-1">{item.label}</span>
                {item.selected ? <Check size={18} aria-hidden="true" className="shrink-0" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

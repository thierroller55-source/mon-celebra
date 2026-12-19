import { useRef } from 'react';

export default function Tabs({ tabs, value, onChange, ariaLabel, className = '' }) {
  const refs = useRef([]);

  const handleKeyDown = (event, index) => {
    let nextIndex = null;

    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = tabs.length - 1;

    if (nextIndex === null) return;

    event.preventDefault();
    onChange(tabs[nextIndex].id);
    refs.current[nextIndex]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      aria-orientation="horizontal"
      className={`flex flex-wrap gap-2 ${className}`}
    >
      {tabs.map((tab, index) => {
        const selected = tab.id === value;

        return (
          <button
            key={tab.id}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`inline-flex min-h-[44px] items-center rounded-pill border px-5 font-ui text-label font-semibold uppercase tracking-label transition-colors ${
              selected ? 'border-gold bg-gold-grad text-on-gold' : 'border-line bg-glass text-muted'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

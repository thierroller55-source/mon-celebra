import { useId } from 'react';

export default function Switch({ checked, onChange, label, description, className = '', ...props }) {
  const generatedId = useId();
  const labelId = `${generatedId}-label`;
  const descriptionId = `${generatedId}-description`;

  return (
    <div className={`flex min-h-[48px] items-center justify-between gap-4 ${className}`}>
      <div className="min-w-0">
        <span id={labelId} className="block font-ui text-label font-semibold uppercase tracking-label text-ink">
          {label}
        </span>
        {description ? (
          <span id={descriptionId} className="mt-1 block text-muted">
            {description}
          </span>
        ) : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        aria-labelledby={labelId}
        aria-describedby={description ? descriptionId : undefined}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex min-h-[44px] min-w-[52px] shrink-0 items-center rounded-pill border p-1 transition-colors ${
          checked ? 'border-gold bg-gold-grad' : 'border-line bg-glass'
        }`}
        {...props}
      >
        <span
          aria-hidden="true"
          className={`h-9 w-9 rounded-pill shadow-glass transition-transform ${
            checked ? 'translate-x-2 bg-on-gold' : 'translate-x-0 bg-muted'
          }`}
        />
      </button>
    </div>
  );
}

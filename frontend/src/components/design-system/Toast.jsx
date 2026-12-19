import { X } from 'lucide-react';

const TONES = {
  info: 'border-line bg-surface text-ink',
  success: 'border-success/50 bg-surface text-ink',
  error: 'border-danger/50 bg-surface text-ink',
};

export default function Toast({ message, tone = 'info', onClose, closeLabel, action }) {
  const role = tone === 'error' ? 'alert' : 'status';

  return (
    <div
      role={role}
      className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-card border px-5 py-4 shadow-glass ${TONES[tone] || TONES.info}`}
    >
      <span className="min-w-0 flex-1 break-words font-ui text-label font-semibold">{message}</span>
      {action}
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="-mr-2 -mt-2 inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-pill text-muted"
        >
          <X size={18} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

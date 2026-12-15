import { useEffect, useRef } from 'react';
import { HelpCircle } from 'lucide-react';

/**
 * Petite fenetre de confirmation accessible (Oui / Non).
 * Utilisee notamment avant la deconnexion.
 */
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Oui',
  cancelLabel = 'Non',
  onConfirm,
  onCancel,
  busy = false,
}) {
  const confirmRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    confirmRef.current?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !busy) onCancel?.();
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-celebra-night/60 p-3 sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="card max-h-[90dvh] w-full max-w-sm space-y-4 overflow-y-auto p-5 text-center sm:p-6"
      >
        <HelpCircle size={40} className="mx-auto text-celebra-gold" />
        <h2 id="confirm-dialog-title" className="text-lg font-bold">
          {title}
        </h2>
        {message && (
          <p className="text-sm text-celebra-dark/75">{message}</p>
        )}
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="btn-outline w-full sm:flex-1 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="btn-primary w-full sm:flex-1 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? '...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useServiceWorkerUpdate } from '../context/ServiceWorkerUpdateContext.jsx';

export default function ServiceWorkerUpdateNotice() {
  const { hasUpdate, reload } = useServiceWorkerUpdate();
  const { t } = useTranslation();

  if (!hasUpdate) return null;

  return (
    <div
      role="status"
      className="pointer-events-auto fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-[60] mx-auto flex max-w-sm flex-wrap items-center gap-x-3 gap-y-2 rounded-card border border-gold/40 bg-surface px-5 py-4 shadow-glass"
    >
      <span className="min-w-0 flex-1 break-words font-ui text-label font-semibold text-ink">
        {t('pwa.updateAvailable')}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={reload}
          className="btn-primary min-h-[44px] px-4 py-2"
        >
          <RefreshCw size={16} aria-hidden="true" />
          {t('pwa.updateAction')}
        </button>
      </div>
    </div>
  );
}

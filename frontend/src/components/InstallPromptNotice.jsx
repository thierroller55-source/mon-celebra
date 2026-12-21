import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useInstallPrompt } from '../context/InstallPromptContext.jsx';

export default function InstallPromptNotice() {
  const { canInstall, installed, standalone, ios, promptInstall } = useInstallPrompt();
  const [dismissed, setDismissed] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const { t } = useTranslation();

  if (dismissed || installed || standalone) return null;
  if (!canInstall && !ios) return null;

  return (
    <div
      role="status"
      className="pointer-events-auto fixed inset-x-4 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-[45] mx-auto max-w-md rounded-card border border-gold/40 bg-surface p-4 shadow-glass md:bottom-auto md:top-[calc(0.75rem+env(safe-area-inset-top))]"
    >
      <div className="flex items-start gap-3">
        <p className="min-w-0 flex-1 break-words font-ui text-label font-semibold text-ink">
          {t('pwa.installTitle')}
        </p>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="-mr-1 -mt-1 inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-pill text-muted"
          aria-label={t('common.close')}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      {showHelp ? (
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-label text-muted">
          <li>{t('pwa.installIosStep1')}</li>
          <li>{t('pwa.installIosStep2')}</li>
        </ol>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {canInstall ? (
          <button
            type="button"
            onClick={() => {
              promptInstall();
              setDismissed(true);
            }}
            className="btn-primary min-h-[44px] px-4 py-2"
          >
            <Download size={16} aria-hidden="true" />
            {t('pwa.installAction')}
          </button>
        ) : null}
        {ios ? (
          <button
            type="button"
            onClick={() => setShowHelp((visible) => !visible)}
            className="btn-outline min-h-[44px] px-4 py-2"
          >
            <Share size={16} aria-hidden="true" />
            {t('pwa.installIosAction')}
          </button>
        ) : null}
      </div>
    </div>
  );
}

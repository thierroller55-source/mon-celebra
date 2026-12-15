import { ArrowRight, Check, Crown, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function PremiumTemplateDialog({ open, template, onClose, onDiscover }) {
  const { t } = useTranslation();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-celebra-night/55 p-3 sm:items-center sm:p-4">
      <div className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-celebra-gold/30 bg-celebra-paper shadow-2xl">
        <div className="bg-gradient-to-br from-celebra-night to-celebra-dark px-5 pb-8 pt-7 text-white sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white/80 transition hover:bg-white/20 hover:text-white"
            aria-label={t('common.close')}
          >
            <X size={18} />
          </button>
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-celebra-gold/20 text-celebra-gold">
            <Crown size={22} />
          </span>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-celebra-gold">
            {t('editor.templatePremium')}
          </p>
          <h2 className="mt-1 font-heading text-2xl font-bold">
            {t('editor.templatePremiumTitle')}
          </h2>
          {template?.name && (
            <p className="mt-2 text-sm text-white/75">
              {t('editor.templatePremiumModel', { name: template.name })}
            </p>
          )}
        </div>

        <div className="space-y-4 px-6 py-5">
          <p className="text-sm text-celebra-dark/75">{t('editor.templatePremiumBody')}</p>
          <ul className="space-y-2 text-sm text-celebra-dark/85">
            {[1, 2, 3].map((index) => (
              <li key={index} className="flex items-start gap-2">
                <Check size={16} className="mt-0.5 shrink-0 text-celebra-gold" />
                <span>{t(`editor.templatePremiumBenefit${index}`)}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            <button type="button" className="btn-primary flex-1" onClick={onDiscover}>
              {t('editor.templateDiscoverOffers')}
              <ArrowRight size={16} />
            </button>
            <button type="button" className="btn-outline" onClick={onClose}>
              {t('editor.templateLater')}
            </button>
          </div>
          <p className="text-center text-[11px] text-celebra-dark/60">
            {t('editor.templatePremiumFootnote')}
          </p>
        </div>
      </div>
    </div>
  );
}

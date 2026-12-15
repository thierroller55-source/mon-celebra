import { Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LANGUAGE_NAMES } from '../../i18n/config.js';
import { useLocale } from '../../context/LocaleContext.jsx';

/**
 * Selecteur de langue accessible (clavier + lecteur d'ecran).
 * Les libelles restent dans leur propre langue (Français / English / Wolof)
 * et aucun drapeau n'est associe au wolof.
 */
export default function LanguageSwitcher({ className = '', variant = 'light' }) {
  const { locale, setLocale, locales } = useLocale();
  const { t } = useTranslation();

  const base =
    variant === 'dark'
      ? 'border-white/25 bg-white/10 text-white'
      : 'border-celebra-dark/15 bg-celebra-paper text-celebra-dark/70';

  return (
    <label
      className={`inline-flex h-11 min-w-[44px] shrink-0 items-center gap-1 rounded-lg border px-2 ${base} ${className}`}
    >
      <Globe size={16} aria-hidden="true" className="shrink-0" />
      <span className="sr-only">{t('common.chooseLanguage')}</span>
      <select
        value={locale}
        onChange={(event) => setLocale(event.target.value)}
        aria-label={t('common.chooseLanguage')}
        className="min-h-[44px] min-w-[44px] max-w-[4.5rem] cursor-pointer bg-transparent text-sm focus:outline-none sm:max-w-none"
      >
        {locales.map((code) => (
          <option key={code} value={code} lang={code}>
            {LANGUAGE_NAMES[code]}
          </option>
        ))}
      </select>
    </label>
  );
}

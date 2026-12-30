import { useTranslation } from 'react-i18next';
import GlassCard from '../design-system/GlassCard.jsx';

export default function PlanCard({ title, subtitle, priceFcfa, features = [], ctaLabel, ctaHref, onCta, highlighted = false, badge, className = '' }) {
  const { t, i18n } = useTranslation();
  const priceLocale = i18n.language === 'en' ? 'en-US' : 'fr-FR';
  const priceLabel = priceFcfa === null || priceFcfa === undefined
    ? t('planCard.free')
    : `${priceFcfa.toLocaleString(priceLocale)} FCFA`;
  const actionClassName = `${highlighted ? 'btn-primary' : 'btn-outline'} mt-6 w-full`;

  return (
    <GlassCard className={`flex flex-col p-6 ${highlighted ? 'border-gold/60 shadow-gold' : ''} ${className}`}>
      {(badge || highlighted) && (
        <span className="mb-3 self-start rounded-pill border border-gold/40 bg-gold/10 px-3 py-1 font-ui text-label font-semibold uppercase tracking-label text-gold">
          {badge || t('planCard.popular')}
        </span>
      )}
      <h3 className="text-2xl font-bold">{title}</h3>
      {subtitle && <p className="mt-2 text-muted">{subtitle}</p>}
      <p className="numeric mt-4 text-3xl font-bold">{priceLabel}</p>
      <ul className="mt-5 flex-1 space-y-3">
        {features.map((feature, index) => (
          <li key={`${title}-${index}`} className="flex items-start gap-3">
            <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-gold" aria-hidden="true" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>
      {ctaLabel && (
        ctaHref ? (
          <a className={actionClassName} href={ctaHref} target="_blank" rel="noopener noreferrer" onClick={onCta}>
            {ctaLabel}
          </a>
        ) : (
          <button type="button" className={actionClassName} onClick={onCta}>{ctaLabel}</button>
        )
      )}
    </GlassCard>
  );
}

import { useTranslation } from 'react-i18next';

export default function PaymentMethods({ methods = [], layout = 'grid', onSelect }) {
  const { t } = useTranslation();
  const isList = layout === 'list';
  const containerClass = isList ? 'mt-5 grid gap-3' : 'mt-5 grid gap-3 sm:grid-cols-2';

  return (
    <div className={containerClass}>
      {methods.map((method) => {
        const cardClass = `flex min-h-[84px] items-center gap-3 rounded-card border border-line bg-white/95 p-4 shadow-sm dark:bg-white/90 ${
          method.enabled ? 'transition-transform hover:-translate-y-0.5 hover:border-gold/60 hover:shadow-gold' : 'opacity-70'
        }`;
        const content = (
          <>
            <img
              src={method.logo}
              alt={method.name}
              className="h-9 w-auto shrink-0 object-contain"
              width={method.id === 'wave' ? 82 : 126}
              height={36}
            />
            <span className="min-w-0 flex-1">
              <span className="block text-label font-semibold text-[#1D1D1B]">
                {method.enabled ? t('pricing.paymentModal.payWith', { name: method.name }) : method.name}
              </span>
              <span className="block text-label text-[#4B4B4B]">
                {method.enabled ? t('pricing.paymentModal.available') : t('pricing.paymentModal.soon')}
              </span>
            </span>
            {method.enabled && <span aria-hidden="true" className="text-gold">→</span>}
          </>
        );

        if (!method.enabled) {
          return (
            <span key={method.id} className={cardClass} aria-label={method.name}>
              {content}
            </span>
          );
        }

        return (
          <a
            key={method.id}
            href={method.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onSelect}
            className={cardClass}
            aria-label={t('pricing.paymentModal.payWith', { name: method.name })}
          >
            {content}
          </a>
        );
      })}
    </div>
  );
}

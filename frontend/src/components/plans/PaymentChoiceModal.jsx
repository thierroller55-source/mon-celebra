import { useTranslation } from 'react-i18next';
import Modal from '../design-system/Modal.jsx';
import { WaveMark, OrangeMoneyMark } from './PaymentMethods.jsx';

export default function PaymentChoiceModal({ open, onClose, waveLink, planName, priceFcfa }) {
  const { t, i18n } = useTranslation();
  const priceLocale = i18n.language === 'en' ? 'en-US' : 'fr-FR';
  const priceLabel = priceFcfa === null || priceFcfa === undefined
    ? ''
    : `${priceFcfa.toLocaleString(priceLocale)} FCFA`;

  const optionClass =
    'flex min-h-[76px] w-full items-center gap-4 rounded-card border border-line bg-glass p-4 text-left';
  const waveContent = (
    <>
      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-pill bg-[#1d5fd6] text-white">
        <WaveMark />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Wave</span>
        <span className="block text-label text-muted">
          {waveLink ? t('pricing.paymentModal.payWithWave') : t('pricing.paymentModal.soon')}
        </span>
      </span>
    </>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('pricing.paymentModal.title')}
      closeLabel={t('common.close')}
      size="sm"
    >
      <p className="text-muted">
        {priceLabel ? `${planName} · ${priceLabel}` : planName}
      </p>
      <div className="mt-5 space-y-3">
        {waveLink ? (
          <a
            href={waveLink}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className={`${optionClass} transition-transform hover:-translate-y-0.5`}
            aria-label={t('pricing.paymentModal.payWithWave')}
          >
            {waveContent}
            <span aria-hidden="true" className="text-gold">→</span>
          </a>
        ) : (
          <span className={`${optionClass} opacity-70`} aria-label="Wave">
            {waveContent}
          </span>
        )}
        <span className={`${optionClass} opacity-70`} aria-label="Orange Money">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-pill bg-[#ff7900] text-white">
            <OrangeMoneyMark />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Orange Money</span>
            <span className="block text-label text-muted">{t('pricing.paymentModal.soon')}</span>
          </span>
        </span>
      </div>
    </Modal>
  );
}

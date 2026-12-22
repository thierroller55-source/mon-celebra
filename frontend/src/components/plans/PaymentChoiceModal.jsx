import { useTranslation } from 'react-i18next';
import Modal from '../design-system/Modal.jsx';
import PaymentMethods from './PaymentMethods.jsx';

export default function PaymentChoiceModal({ open, onClose, methods = [], planName, priceFcfa }) {
  const { t, i18n } = useTranslation();
  const priceLocale = i18n.language === 'en' ? 'en-US' : 'fr-FR';
  const priceLabel = priceFcfa === null || priceFcfa === undefined
    ? ''
    : `${priceFcfa.toLocaleString(priceLocale)} FCFA`;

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
      <PaymentMethods methods={methods} layout="list" onSelect={onClose} />
    </Modal>
  );
}

import { useTranslation } from 'react-i18next';
import Modal from '../design-system/Modal.jsx';
import PaymentMethods from './PaymentMethods.jsx';
import { buildPassRequestMessage, buildWhatsAppUrl } from '../../lib/whatsapp.js';

export default function PaymentChoiceModal({ open, onClose, methods = [], planName, priceFcfa }) {
  const { t, i18n } = useTranslation();
  const priceLocale = i18n.language === 'en' ? 'en-US' : 'fr-FR';
  const priceLabel = priceFcfa === null || priceFcfa === undefined
    ? ''
    : `${priceFcfa.toLocaleString(priceLocale)} FCFA`;
  const whatsappHref = buildWhatsAppUrl(buildPassRequestMessage(planName, priceFcfa));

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
      <p className="mt-2 text-sm text-muted">
        Choisissez un moyen de paiement. Le message WhatsApp est pré-rempli avec le nom du forfait.
      </p>
      <PaymentMethods methods={methods} layout="list" onSelect={onClose} />
      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClose}
        className="mt-3 btn-outline inline-flex min-h-[44px] w-full justify-center px-4 text-sm"
      >
        Confirmer via WhatsApp
      </a>
    </Modal>
  );
}

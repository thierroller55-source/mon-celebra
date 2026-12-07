/**
 * Configuration centralisee du contact WhatsApp.
 * Modifier uniquement WHATSAPP_NUMBER_DEFAULT (ou VITE_WHATSAPP_NUMBER)
 * pour changer le numero utilise dans toute l'application.
 */
const WHATSAPP_NUMBER_DEFAULT = '221765711533';

function normalizeWhatsAppNumber(value) {
  const digits = String(value || '')
    .replace(/[^\d]/g, '')
    .replace(/^00/, '');
  return digits || WHATSAPP_NUMBER_DEFAULT;
}

export const WHATSAPP_NUMBER = normalizeWhatsAppNumber(
  import.meta.env?.VITE_WHATSAPP_NUMBER || WHATSAPP_NUMBER_DEFAULT,
);

export function buildWhatsAppUrl(message = '') {
  const base = `https://wa.me/${WHATSAPP_NUMBER}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function formatPriceFcfa(priceFcfa) {
  if (priceFcfa === null || priceFcfa === undefined || priceFcfa === '') return '';
  const amount = Number(priceFcfa);
  return Number.isFinite(amount) ? amount.toLocaleString('fr-FR') : '';
}

export function buildPassRequestMessage(planName, priceFcfa) {
  const price = formatPriceFcfa(priceFcfa);
  if (!planName || !price) return buildContactMessage();
  return [
    'Bonjour Mon Celebra !',
    '',
    'Je souhaite souscrire à votre offre Premium.',
    '',
    `Pass sélectionné : ${planName}`,
    `Prix : ${price} FCFA.`,
    '',
    'Je souhaite obtenir les informations nécessaires pour effectuer mon paiement et activer mon compte.',
    '',
    'Merci !',
  ].join('\n');
}

export function buildContactMessage() {
  return "Bonjour, je souhaite avoir plus d'informations sur les offres et les tarifs de Mon Celebra. Je voudrais également connaître la procédure pour activer mon compte.\n\nMerci !";
}

export const WAVE_PAYMENT_LINK = 'https://pay.wave.com/m/M_sn_mTGLL0uMRBOF/c/sn/';

const METHODS = [
  {
    id: 'wave',
    name: 'Wave',
    logo: '/images/payments/wave-logo.png',
    linkKey: 'waveLink',
    envKey: 'VITE_WAVE_PAYMENT_LINK',
    fallback: WAVE_PAYMENT_LINK,
  },
  {
    id: 'orange_money',
    name: 'Orange Money',
    logo: '/images/payments/orange-money-logo.svg',
    linkKey: 'orangeMoneyLink',
    envKey: 'VITE_ORANGE_MONEY_LINK',
  },
];

export function getPaymentMethods(paymentInfo = {}) {
  return METHODS.map((method) => {
    const href = paymentInfo?.[method.linkKey] || import.meta.env?.[method.envKey] || method.fallback || null;
    return {
      ...method,
      href,
      enabled: Boolean(href),
    };
  });
}

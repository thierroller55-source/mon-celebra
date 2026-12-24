export const SITE_URL = (
  import.meta.env?.VITE_PUBLIC_URL || 'https://mon-celebra.vercel.app'
).replace(/\/+$/, '');

export const SITE_NAME = 'Mon Celebra';

const INVITE_PREFIX =
  '🎉 Découvrez Mon Celebra ! Créez et partagez facilement vos invitations pour vos mariages, anniversaires, baptêmes et autres événements. Rejoignez-nous dès maintenant :';

export function getInviteText(url = SITE_URL) {
  return `${INVITE_PREFIX} ${url}`;
}

export function getShareData(url = SITE_URL, text = getInviteText(url)) {
  return {
    title: SITE_NAME,
    text,
    url,
  };
}

export function canNativeShare(data = getShareData()) {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false;
  if (typeof navigator.canShare === 'function' && !navigator.canShare(data)) return false;
  return true;
}

export async function nativeShareSite(data = getShareData()) {
  if (!canNativeShare(data)) return { status: 'unsupported' };
  try {
    await navigator.share(data);
    return { status: 'shared' };
  } catch (err) {
    if (err?.name === 'AbortError') return { status: 'cancelled' };
    return { status: 'error', error: err };
  }
}

export function getShareLinks(url = SITE_URL, text = getInviteText(url)) {
  const encodedUrl = encodeURIComponent(url);
  const encodedText = encodeURIComponent(text);
  return {
    whatsapp: `https://wa.me/?text=${encodedText}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    messenger: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    telegram: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
    sms: `sms:?&body=${encodedText}`,
    email: `mailto:?subject=${encodeURIComponent(`${SITE_NAME} - ${text.slice(0, 60)}`)}&body=${encodedText}`,
  };
}

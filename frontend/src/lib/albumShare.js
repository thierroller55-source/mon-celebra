export const ALBUM_SHARE_TEXT = 'Découvrez cet album photo sur Mon Celebra :';

export function buildAlbumWhatsAppUrl(url) {
  return `https://wa.me/?text=${encodeURIComponent(`${ALBUM_SHARE_TEXT} ${url}`)}`;
}

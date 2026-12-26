import { useState } from 'react';
import { Check, Copy, Download, Share2 } from 'lucide-react';
import { copyText } from '../../lib/clipboard.js';
import { canNativeShare } from '../../lib/shareSite.js';
import { albumDownloadUrl, publicAlbumUrl } from '../../services/album.service.js';
import { ALBUM_SHARE_TEXT, buildAlbumWhatsAppUrl } from '../../lib/albumShare.js';

/** Boutons de partage reutilises par la gestion d'album et la page publique. */
export default function AlbumShareButtons({ slug, accessCode = '', compact = false }) {
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  const url = publicAlbumUrl(slug, accessCode);
  const native = canNativeShare({ title: 'Album photo - Mon Celebra', text: ALBUM_SHARE_TEXT, url });

  const handleCopy = async () => {
    const ok = await copyText(url);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleNative = async () => {
    setSharing(true);
    try {
      await navigator.share({ title: 'Album photo - Mon Celebra', text: ALBUM_SHARE_TEXT, url });
    } catch {
      // Annulation utilisateur : rien a signaler.
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleCopy}
        className="btn-primary min-h-[44px] px-3 text-sm"
      >
        {copied ? <Check size={16} /> : <Copy size={16} />}
        <span>{copied ? 'Lien copié !' : 'Copier le lien'}</span>
      </button>
      <a
        href={buildAlbumWhatsAppUrl(url)}
        target="_blank"
        rel="noopener noreferrer"
        className="btn-outline min-h-[44px] px-3 text-sm"
      >
        <span aria-hidden="true">💬</span>
        <span>WhatsApp</span>
      </a>
      {native && (
        <button
          type="button"
          onClick={handleNative}
          disabled={sharing}
          className="btn-outline min-h-[44px] px-3 text-sm"
        >
          <Share2 size={16} />
          <span>Partager</span>
        </button>
      )}
      {!compact && (
        <a
          href={albumDownloadUrl(slug, accessCode)}
          className="btn-outline min-h-[44px] px-3 text-sm"
        >
          <Download size={16} />
          <span>Tout télécharger</span>
        </a>
      )}
    </div>
  );
}

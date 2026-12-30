import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, Copy, Navigation } from 'lucide-react';
import {
  appleMapsQueryUrl,
  appleMapsUrl,
  googleMapsDirQueryUrl,
  googleMapsDirUrl,
  hasGeo,
  wazeQueryUrl,
  wazeUrl,
} from '../../lib/geo.js';

/**
 * Bouton compact qui propose d'ouvrir l'itineraire vers un lieu dans
 * l'application de navigation de l'utilisateur (Google Maps, Waze, Apple Plans)
 * ou de copier l'adresse.
 */
export default function DirectionsButton({ location, className = '' }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef(null);
  const menuRef = useRef(null);

  const { latitude, longitude } = location || {};
  const positioned = hasGeo(latitude, longitude);
  const address = [location?.address, location?.name, location?.label]
    .map((value) => String(value || '').trim())
    .find(Boolean);
  const destination = positioned ? `${latitude},${longitude}` : address;

  useEffect(() => {
    if (!open) return;
    const handleClick = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    };
    const handleKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    // Le menu est dans le flux sur mobile : on le fait remonter dans le champ
    // visible en gardant une marge pour la banniere « Installer l'app » fixe.
    const frame = requestAnimationFrame(() => {
      menuRef.current?.scrollIntoView({ block: 'nearest' });
    });
    document.addEventListener('pointerdown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointerdown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  if (!location || !destination) return null;

  const copyText = address || destination;

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(copyText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* presse-papier indisponible */
    }
    setOpen(false);
  };

  const apps = [
    {
      key: 'googleMaps',
      label: 'Google Maps',
      href: positioned
        ? googleMapsDirUrl(latitude, longitude)
        : googleMapsDirQueryUrl(destination),
    },
    {
      key: 'waze',
      label: t('publicPage.waze'),
      href: positioned ? wazeUrl(latitude, longitude) : wazeQueryUrl(destination),
    },
    {
      key: 'appleMaps',
      label: t('publicPage.appleMaps'),
      href: positioned ? appleMapsUrl(latitude, longitude) : appleMapsQueryUrl(destination),
    },
  ];

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        className="btn-outline min-h-[44px] w-full"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Navigation size={16} />
        <span className="min-w-0 break-words">{t('publicPage.itinerary')}</span>
        <ChevronDown size={15} className={open ? 'shrink-0 rotate-180 transition' : 'shrink-0 transition'} />
      </button>

      {open && (
        <div
          ref={menuRef}
          role="menu"
          className="z-[45] mt-1 max-h-[min(70dvh,24rem)] scroll-mb-44 overflow-y-auto rounded-card border border-line bg-surface text-ink shadow-card lg:absolute lg:inset-x-0 lg:bottom-auto lg:left-0 lg:right-0 lg:top-full lg:mt-2 lg:max-h-[min(60dvh,24rem)] lg:scroll-mb-0"
        >
          {apps.map((app) => (
            <a
              key={app.key}
              role="menuitem"
              href={app.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[44px] items-center gap-2 px-4 py-3 text-body hover:bg-gold/10"
              onClick={() => setOpen(false)}
            >
              <Navigation size={18} className="shrink-0 text-gold" />
              <span className="min-w-0 break-words">{app.label}</span>
            </a>
          ))}
          <button
            type="button"
            role="menuitem"
            className="flex min-h-[44px] w-full items-center gap-2 border-t border-line px-4 py-3 text-left text-body hover:bg-gold/10"
            onClick={handleCopy}
          >
            {copied ? (
              <Check size={18} className="shrink-0 text-gold" />
            ) : (
              <Copy size={18} className="shrink-0 text-gold" />
            )}
            <span className="min-w-0 break-words">{copied ? t('publicPage.addressCopied') : t('publicPage.copyAddress')}</span>
          </button>
        </div>
      )}
    </div>
  );
}

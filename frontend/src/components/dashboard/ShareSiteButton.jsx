import { useEffect, useState } from 'react';
import {
  Copy,
  Ellipsis,
  Mail,
  MessageSquare,
  Share2,
  Smartphone,
  UserPlus,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Modal from '../design-system/Modal.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useInstallPrompt } from '../../context/InstallPromptContext.jsx';
import { useShareSite } from '../../context/ShareSiteContext.jsx';
import { copyText } from '../../lib/clipboard.js';
import {
  SITE_URL,
  getShareLinks,
  nativeShareSite,
} from '../../lib/shareSite.js';

function WhatsAppIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

function FacebookIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.77-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.88h2.78l-.44 2.91h-2.34V22C18.34 21.24 22 17.08 22 12.06Z" />
    </svg>
  );
}

function MessengerIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2C6.36 2 2 6.14 2 11.72c0 2.98 1.32 5.64 3.4 7.42v2.64l2.79-1.53c1.19.33 2.48.51 3.81.51 5.64 0 10-4.14 10-9.72C22 6.14 17.64 2 12 2Zm1.14 12.94-2.56-2.73-4.98 2.73 5.47-5.8 2.62 2.73 4.92-2.73-5.47 5.8Z" />
    </svg>
  );
}

function TelegramIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M21.9 4.3 2.4 11.7c-1.3.5-1.3 1.2-.2 1.6l4.9 1.5 1.9 5.8c.2.7.1 1 .9 1 .6 0 .9-.3 1.3-.7l2.4-2.3 4.9 3.6c.9.5 1.5.2 1.7-.8l3.1-14.7c.3-1.3-.5-1.9-1.4-1.6ZM8.9 14.2l9.6-6.1c.5-.3.9-.1.5.2l-7.8 7.1-.3 3.2-1.4-4.1-1.6-1.3c-.3-.2-.3-.4.3-.7l.7-.3Z" />
    </svg>
  );
}

export default function ShareSiteButton() {
  const { t } = useTranslation();
  const toast = useToast();
  const { canInstall, installed, standalone, ios } = useInstallPrompt();
  const { open, setOpen, share, nativeSupported, shareData } = useShareSite();
  const [musicControl, setMusicControl] = useState(false);
  const inviteText = t('shareSite.inviteText', { url: SITE_URL });

  const installNoticeVisible = !installed && !standalone && (canInstall || ios);

  useEffect(() => {
    const sync = () =>
      setMusicControl(Boolean(document.querySelector('[data-floating-music-control]')));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-floating-music-control'],
    });
    return () => observer.disconnect();
  }, []);

  const bottomPadding = musicControl
    ? installNoticeVisible
      ? 'pb-[calc(13rem+env(safe-area-inset-bottom))] md:pb-[calc(4.75rem+env(safe-area-inset-bottom))]'
      : 'pb-[calc(4.75rem+env(safe-area-inset-bottom))]'
    : installNoticeVisible
      ? 'pb-[calc(8.5rem+env(safe-area-inset-bottom))] md:pb-[calc(1.5rem+env(safe-area-inset-bottom))]'
      : 'pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-[calc(1.5rem+env(safe-area-inset-bottom))]';

  const handleNativeFromModal = async () => {
    const result = await nativeShareSite(shareData);
    if (result.status === 'shared') setOpen(false);
  };

  const handleInvite = async () => {
    if (nativeSupported) {
      const result = await nativeShareSite(shareData);
      if (result.status === 'shared') {
        setOpen(false);
        return;
      }
      if (result.status === 'cancelled') return;
    }
    const ok = await copyText(inviteText);
    if (ok) {
      toast.success(t('shareSite.inviteCopied'));
      setOpen(false);
    } else {
      toast.error(t('common.copyFailed'));
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyText(SITE_URL);
    if (ok) {
      toast.success(t('common.linkCopiedSuccess'));
    } else {
      toast.error(t('common.copyFailed'));
    }
  };

  const handleMessenger = async () => {
    if (nativeSupported) {
      await handleNativeFromModal();
      return;
    }
    window.open(getShareLinks().messenger, '_blank', 'noopener,noreferrer');
  };

  const links = getShareLinks(SITE_URL, inviteText);
  const channelClass =
    'flex min-h-[56px] min-w-0 items-center justify-center gap-2 rounded-2xl border border-line bg-glass px-3 py-2 text-label font-semibold text-ink transition hover:border-gold/60 hover:bg-surface';
  const channels = [
    { key: 'whatsapp', label: t('shareSite.whatsapp'), href: links.whatsapp, external: true, color: '#25D366', icon: <WhatsAppIcon /> },
    { key: 'facebook', label: t('shareSite.facebook'), href: links.facebook, external: true, color: '#1877F2', icon: <FacebookIcon /> },
    { key: 'messenger', label: t('shareSite.messenger'), onClick: handleMessenger, color: '#0084FF', icon: <MessengerIcon /> },
    { key: 'telegram', label: t('shareSite.telegram'), href: links.telegram, external: true, color: '#26A5E4', icon: <TelegramIcon /> },
    { key: 'sms', label: t('shareSite.sms'), href: links.sms, color: 'var(--gold)', icon: <MessageSquare size={20} aria-hidden="true" /> },
    { key: 'email', label: t('shareSite.email'), href: links.email, color: 'var(--gold)', icon: <Mail size={20} aria-hidden="true" /> },
  ];

  return (
    <>
      <div
        data-share-site-bar="true"
        className={`pointer-events-none fixed inset-x-0 bottom-0 z-40 hidden items-end justify-end px-3 sm:px-6 md:flex ${bottomPadding}`}
      >
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            data-testid="share-site-button"
            onClick={share}
            className="btn-primary min-h-[48px] px-4 text-label shadow-gold sm:px-5"
          >
            <Share2 size={18} aria-hidden="true" />
            <span className="whitespace-nowrap">{t('shareSite.button')}</span>
          </button>
          {nativeSupported && (
            <button
              type="button"
              data-testid="share-site-options"
              onClick={() => setOpen(true)}
              aria-label={t('shareSite.moreOptions')}
              title={t('shareSite.moreOptions')}
              className="btn-outline min-h-[48px] min-w-[48px] px-3"
            >
              <Ellipsis size={18} aria-hidden="true" />
              <span className="sr-only">{t('shareSite.options')}</span>
            </button>
          )}
        </div>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t('shareSite.title')}
        closeLabel={t('common.close')}
        size="sm"
      >
        <p className="text-base text-muted">{t('shareSite.subtitle')}</p>
        <p className="mt-3 break-all rounded-2xl border border-line bg-glass px-3 py-2 text-label font-semibold text-ink">
          <span className="mr-2 text-muted">{t('shareSite.linkLabel')} :</span>
          {SITE_URL}
        </p>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            data-testid="share-site-invite"
            onClick={handleInvite}
            className="btn-primary min-h-[48px] px-4 text-label"
          >
            <UserPlus size={18} aria-hidden="true" />
            {t('shareSite.invite')}
          </button>
          <button
            type="button"
            data-testid="share-site-copy"
            onClick={handleCopyLink}
            className="btn-outline min-h-[48px] px-4 text-label"
          >
            <Copy size={18} aria-hidden="true" />
            {t('shareSite.copyLink')}
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          {channels.map(({ key, label, href, external, onClick, color, icon }) =>
            onClick ? (
              <button
                key={key}
                type="button"
                data-testid={`share-site-${key}`}
                onClick={onClick}
                className={channelClass}
              >
                <span className="shrink-0" style={{ color }}>{icon}</span>
                <span className="break-words">{label}</span>
              </button>
            ) : (
              <a
                key={key}
                data-testid={`share-site-${key}`}
                href={href}
                {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className={channelClass}
              >
                <span className="shrink-0" style={{ color }}>{icon}</span>
                <span className="break-words">{label}</span>
              </a>
            ),
          )}
          {nativeSupported && (
            <button
              type="button"
              data-testid="share-site-native"
              onClick={handleNativeFromModal}
              className={channelClass}
            >
              <span className="shrink-0 text-gold"><Smartphone size={20} aria-hidden="true" /></span>
              <span className="break-words">{t('shareSite.otherApps')}</span>
            </button>
          )}
        </div>
      </Modal>
    </>
  );
}

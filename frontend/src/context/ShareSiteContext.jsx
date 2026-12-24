import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  SITE_URL,
  canNativeShare,
  getShareData,
  nativeShareSite,
} from '../lib/shareSite.js';

const ShareSiteContext = createContext(null);

export function ShareSiteProvider({ children }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const nativeSupported = canNativeShare();
  const shareData = useMemo(
    () => getShareData(SITE_URL, t('shareSite.inviteText', { url: SITE_URL })),
    [t],
  );

  const share = useCallback(async () => {
    if (!nativeSupported) {
      setOpen(true);
      return;
    }
    const result = await nativeShareSite(shareData);
    if (result.status === 'error') setOpen(true);
  }, [nativeSupported, shareData]);

  const value = useMemo(
    () => ({ open, setOpen, share, nativeSupported, shareData }),
    [open, share, nativeSupported, shareData],
  );

  return <ShareSiteContext.Provider value={value}>{children}</ShareSiteContext.Provider>;
}

export function useShareSite() {
  return useContext(ShareSiteContext);
}

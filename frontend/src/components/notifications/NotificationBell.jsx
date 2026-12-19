import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell } from 'lucide-react';
import { notificationService } from '../../services/notification.service.js';
import { getErrorMessage } from '../../services/api.js';

export default function NotificationBell() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);

  const load = async () => {
    try {
      const [c, n] = await Promise.all([
        notificationService.unreadCount(),
        notificationService.list(),
      ]);
      setCount(c);
      setItems(n);
    } catch (err) {
      console.warn(getErrorMessage(err));
    }
  };

  useEffect(() => {
    let active = true;
    load().then(() => {
      if (!active) return;
    });
    return () => {
      active = false;
    };
  }, []);

  const handleMarkAll = async () => {
    try {
      await notificationService.markAllRead();
      setCount(0);
      setItems((prev) => prev.map((i) => ({ ...i, read: true })));
    } catch (err) {
      console.warn(getErrorMessage(err));
    }
  };

  const handleOpenItem = async (item) => {
    if (!item.read) {
      try {
        await notificationService.markRead(item._id);
        setItems((prev) => prev.map((i) => (i._id === item._id ? { ...i, read: true } : i)));
        setCount((c) => Math.max(0, c - 1));
      } catch (err) {
        console.warn(getErrorMessage(err));
      }
    }
    setOpen(false);
    if (item.link) navigate(item.link);
  };

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-pill border border-line bg-glass px-2.5 text-sm"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="true"
        aria-expanded={open}
      >
        <Bell size={18} />
        <span className="hidden font-ui text-label font-semibold text-muted sm:inline">
          {t('common.notifications')}
        </span>
        {count > 0 && (
          <span className="numeric absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 font-ui text-label font-semibold text-white">
            {count > 9 ? '9+' : count}
          </span>
        )}
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label={t('common.close')}
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="fixed left-3 right-3 top-[calc(env(safe-area-inset-top)+4rem)] z-50 max-h-[min(70dvh,32rem)] overflow-y-auto overflow-x-hidden rounded-card border border-line bg-surface shadow-glass sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80 sm:max-w-[calc(100dvw-2rem)]">
            <div className="flex items-center justify-between border-b border-line px-4 py-2">
              <p className="font-ui text-label font-semibold uppercase tracking-label text-muted">{t('common.notifications')}</p>
              {count > 0 && (
                <button
                  type="button"
                  className="inline-flex min-h-[44px] items-center text-sm font-medium text-gold hover:underline"
                  onClick={handleMarkAll}
                >
                  {t('common.markAllRead')}
                </button>
              )}
            </div>
            {items.length === 0 ? (
              <p className="px-4 py-6 text-center text-muted">
                {t('common.noNotifications')}
              </p>
            ) : (
              <ul className="divide-y divide-line/60">
                {items.map((item) => (
                  <li key={item._id}>
                    <button
                      type="button"
                      onClick={() => handleOpenItem(item)}
                      className={`flex min-h-[44px] w-full items-start gap-2 px-4 py-3 text-left hover:bg-surface/70 ${
                        item.read ? 'text-muted' : 'text-ink'
                      }`}
                    >
                      {!item.read && (
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-gold" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{item.title}</span>
                        {item.message && (
                          <span className="mt-0.5 block break-words font-ui text-label text-muted">
                            {item.message}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}

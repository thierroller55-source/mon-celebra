import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Loader2, RotateCcw, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocale, useLocalePath } from '../../context/LocaleContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { eventService } from '../../services/event.service.js';
import { getErrorMessage } from '../../services/api.js';
import { formatDate } from '../../lib/date.js';

const RETENTION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

function daysRemaining(deletedAt) {
  if (!deletedAt) return RETENTION_DAYS;
  const elapsed = Date.now() - new Date(deletedAt).getTime();
  const days = Math.floor(elapsed / DAY_MS);
  return Math.max(0, RETENTION_DAYS - days);
}

export default function Trash() {
  const { t } = useTranslation();
  const toast = useToast();
  const { locale } = useLocale();
  const lp = useLocalePath();

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await eventService.listTrash();
      setEvents(data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleRestore = async (event) => {
    setBusyId(event._id);
    try {
      await eventService.restore(event._id);
      setEvents((list) => list.filter((e) => e._id !== event._id));
      toast.success(t('trash.restored'));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handlePermanentDelete = async (event) => {
    const message = t('trash.permanentConfirm');
    if (!window.confirm(message)) return;
    setBusyId(event._id);
    try {
      await eventService.permanentDelete(event._id);
      setEvents((list) => list.filter((e) => e._id !== event._id));
      toast.success(t('trash.permanentlyDeleted'));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to={lp('/dashboard')}
            className="mb-2 inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-muted hover:text-ink"
          >
            <ArrowLeft size={16} />
            {t('trash.back')}
          </Link>
          <h1 className="font-display text-4xl font-bold text-ink">{t('trash.title')}</h1>
          <p className="mt-2 text-base text-muted">{t('trash.subtitle')}</p>
        </div>
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-card border border-danger/30 bg-danger/10 px-4 py-3 text-base text-danger">
          {error}
        </p>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted">
          <Loader2 className="animate-spin" size={20} />
          {t('common.loading')}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-card border border-line bg-surface/85 p-10 text-center shadow-card backdrop-blur-glass">
          <p className="text-base text-muted">{t('trash.empty')}</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {events.map((event) => {
            const left = daysRemaining(event.deletedAt);
            const busy = busyId === event._id;
            return (
              <article
                key={event._id}
                className="flex flex-col overflow-hidden rounded-card border border-line bg-surface/85 shadow-card backdrop-blur-glass"
              >
                <div className="p-4">
                  <div className="flex h-32 items-center justify-center overflow-hidden rounded-2xl border border-line bg-paper/50 text-sm text-paper">
                    {event.mainImage?.url ? (
                      <img
                        src={event.mainImage.url}
                        alt={event.title}
                        className="max-h-32 w-full object-contain"
                      />
                    ) : (
                      <span
                        className="flex h-full w-full items-center justify-center px-3 text-center"
                        style={{
                          background: `linear-gradient(135deg, ${
                            event.design?.primaryColor || 'var(--gold)'
                          }, ${event.design?.secondaryColor || 'var(--ink)'})`,
                        }}
                      >
                        {t('dashboard.noPoster')}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col gap-3 px-4 pb-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="break-words text-2xl font-bold leading-tight text-ink">
                        {event.title}
                      </h2>
                      <p className="mt-1 text-label font-semibold uppercase tracking-label text-muted">
                        {event.category}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full border border-line bg-danger/10 px-2.5 py-1 text-label font-semibold text-danger">
                      {t('trash.daysLeft', { count: left })}
                    </span>
                  </div>

                  <div className="space-y-1 text-sm text-muted">
                    <p>
                      {t('trash.eventDate')} : {formatDate(event.date, { locale })}
                    </p>
                    <p>
                      {t('trash.deletedAt')} : {formatDate(event.deletedAt, { locale })}
                    </p>
                  </div>

                  <div className="mt-auto grid grid-cols-2 gap-2 pt-2">
                    <button
                      type="button"
                      className="btn-outline w-full justify-center"
                      disabled={busy}
                      onClick={() => handleRestore(event)}
                    >
                      {busy ? (
                        <Loader2 className="animate-spin" size={15} />
                      ) : (
                        <RotateCcw size={15} />
                      )}
                      {t('trash.restore')}
                    </button>
                    <button
                      type="button"
                      className="btn-outline w-full justify-center text-danger"
                      disabled={busy}
                      onClick={() => handlePermanentDelete(event)}
                    >
                      <Trash2 size={15} />
                      {t('trash.deleteForever')}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

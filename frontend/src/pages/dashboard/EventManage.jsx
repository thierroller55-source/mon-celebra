import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Loader2,
  Download,
  Check,
  X,
  Trash2,
  ExternalLink,
  Users,
  MessageSquare,
  Eye,
  Pencil,
  Share2,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { eventService } from '../../services/event.service.js';
import { getErrorMessage } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useTranslation } from 'react-i18next';
import PosterDownload from '../../components/event/PosterDownload.jsx';
import { copyText } from '../../lib/clipboard.js';
import { publicEventUrl } from '../../lib/poster.js';

const RESPONSE_LABELS = { yes: 'Oui', no: 'Non', maybe: 'Peut-etre' };
const HOST_RESPONSE_LABELS = { accepted: 'Accepte', declined: 'Refuse' };
const STATUS_STYLES = {
  approved: 'bg-success/10 text-success',
  pending: 'bg-gold/10 text-gold',
  rejected: 'bg-danger/10 text-danger',
};

function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function EventManage() {
  const { id } = useParams();
  const toast = useToast();
  const { t } = useTranslation();

  const [event, setEvent] = useState(null);
  const [rsvps, setRsvps] = useState([]);
  const [stats, setStats] = useState({});
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('rsvp');
  const [busyId, setBusyId] = useState(null);
  const [shareBusy, setShareBusy] = useState(null);
  const [preview, setPreview] = useState(null);
  const [previewError, setPreviewError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      eventService.get(id),
      eventService.listRsvp(id),
      eventService.listGuestbook(id),
    ])
      .then(([ev, rsvpData, guestbook]) => {
        if (!active) return;
        setEvent(ev);
        setRsvps(rsvpData.rsvps);
        setStats(rsvpData.stats || {});
        setMessages(guestbook);
      })
      .catch((err) => active && setError(getErrorMessage(err)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  const handleExport = async () => {
    try {
      const blob = await eventService.exportRsvp(id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `rsvp-${event?.slug || id}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleShareLink = async () => {
    if (!event) return;
    const url = publicEventUrl(event.slug, event.share?.version);
    const text = t('common.shareMessage', { title: event.title, url });
    const shareData = { title: event.title, text };
    if (navigator.share && (!navigator.canShare || navigator.canShare(shareData))) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    const ok = await copyText(url);
    if (ok) toast.success(t('common.linkCopiedSuccess'));
    else toast.error(t('common.copyFailed'));
  };

  const handleCheckPreview = async () => {
    setShareBusy('check');
    setPreviewError('');
    try {
      setPreview(await eventService.checkShare(id));
    } catch (err) {
      setPreviewError(getErrorMessage(err));
    } finally {
      setShareBusy(null);
    }
  };

  const handleRefreshPreview = async () => {
    setShareBusy('refresh');
    setPreviewError('');
    try {
      const updated = await eventService.refreshShare(id);
      setEvent(updated);
      toast.success(t('preview.updated'));
      setPreview(await eventService.checkShare(id));
    } catch (err) {
      setPreviewError(getErrorMessage(err));
    } finally {
      setShareBusy(null);
    }
  };

  const handleModerate = async (msgId, status) => {
    setBusyId(msgId);
    try {
      const updated = await eventService.moderateGuestbook(id, msgId, status);
      setMessages((list) => list.map((m) => (m._id === msgId ? updated : m)));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteMessage = async (msgId) => {
    if (!window.confirm('Supprimer ce message ?')) return;
    setBusyId(msgId);
    try {
      await eventService.deleteGuestbookMessage(id, msgId);
      setMessages((list) => list.filter((m) => m._id !== msgId));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleRespond = async (rsvpId, hostResponse) => {
    setBusyId(rsvpId);
    try {
      const updated = await eventService.respondRsvp(id, rsvpId, hostResponse);
      setRsvps((list) => list.map((r) => (r._id === rsvpId ? updated : r)));
      toast.success('Reponse envoyee.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-muted">
        <Loader2 className="animate-spin" size={20} />
        Chargement...
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <p role="alert" className="rounded-card border border-danger/30 bg-danger/10 px-4 py-3 text-base text-danger">
          {error}
        </p>
        <Link to="/dashboard" className="btn-outline mt-4">
          <ArrowLeft size={16} /> Retour
        </Link>
      </div>
    );
  }

  const pendingCount = messages.filter((m) => m.status === 'pending').length;

  return (
    <div className="mx-auto w-full max-w-4xl">
      <Link to="/dashboard" className="mb-4 inline-flex min-h-[44px] items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft size={15} /> Mes evenements
      </Link>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-bold text-ink">{event?.title}</h1>
          <p className="mt-1 text-base text-muted">
            Suivi des confirmations et du livre d&apos;or.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/dashboard/evenements/${id}/apercu`} className="btn-outline">
            <Eye size={15} /> Apercu
          </Link>
          <Link to={`/dashboard/evenements/${id}/editer`} className="btn-outline">
            <Pencil size={15} /> Modifier
          </Link>
          {event?.status === 'published' && (
            <Link to={`/e/${event.slug}`} className="btn-outline">
              <ExternalLink size={15} /> Voir la page
            </Link>
          )}
          <button type="button" className="btn-outline" onClick={handleShareLink}>
            <Share2 size={15} /> {t('common.share')}
          </button>
        </div>
      </div>


      {event?.settings?.music?.available === false && (
        <p className="mb-6 flex items-start gap-2 rounded-card border border-gold/25 bg-gold/10 px-4 py-3 text-base text-ink">
          <AlertTriangle size={17} className="mt-0.5 shrink-0" />
          {t('dashboard.musicUnavailable')}
        </p>
      )}

      <div className="mb-6 rounded-card border border-line bg-surface/85 p-4 shadow-card backdrop-blur-glass">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-muted">
              <ShieldCheck size={16} /> {t('preview.title')}
            </h2>
            <p className="mt-1 text-sm text-muted">{t('preview.hint')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-outline"
              onClick={handleCheckPreview}
              disabled={Boolean(shareBusy)}
            >
              {shareBusy === 'check' ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Eye size={15} />
              )}
              {t('preview.check')}
            </button>
            <button
              type="button"
              className="btn-outline"
              onClick={handleRefreshPreview}
              disabled={Boolean(shareBusy)}
            >
              {shareBusy === 'refresh' ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <RefreshCw size={15} />
              )}
              {t('preview.refresh')}
            </button>
          </div>
        </div>

        {event?.status !== 'published' && (
          <p className="mt-3 rounded-card border border-gold/25 bg-gold/10 px-3 py-2 text-sm text-ink">
            {t('preview.draftHint')}
          </p>
        )}

        {previewError && (
          <p role="alert" className="mt-3 rounded-card border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {previewError}
          </p>
        )}

        {preview && (
          <div className="mt-4 space-y-3">
            <p
              className={`flex items-center gap-2 rounded-card px-3 py-2 text-sm font-medium ${
                preview.ok ? 'bg-success/10 text-success' : 'bg-gold/10 text-gold'
              }`}
            >
              {preview.ok ? <Check size={16} /> : <AlertTriangle size={16} />}
              {preview.ok ? t('preview.ok') : t('preview.issues')}
            </p>
            <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
              <dl className="space-y-2 text-sm">
                <div>
                  <dt className="text-label font-semibold uppercase tracking-label text-muted">
                    {t('preview.fields.title')}
                  </dt>
                  <dd className="font-medium">{preview.tags['og:title'] || '—'}</dd>
                </div>
                <div>
                  <dt className="text-label font-semibold uppercase tracking-label text-muted">
                    {t('preview.fields.description')}
                  </dt>
                  <dd>{preview.tags['og:description'] || '—'}</dd>
                </div>
                <div>
                  <dt className="text-label font-semibold uppercase tracking-label text-muted">
                    {t('preview.fields.status')}
                  </dt>
                  <dd>
                    HTTP {preview.status} · {preview.redirects.length} redirection(s) ·{' '}
                    {preview.elapsedMs} ms
                  </dd>
                </div>
                {!preview.ok && (
                  <div>
                    <dt className="text-label font-semibold uppercase tracking-label text-muted">
                      {t('preview.fields.issues')}
                    </dt>
                    <dd>
                      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-gold">
                        {preview.checks
                          .filter((check) => !check.ok)
                          .map((check) => (
                            <li key={check.key}>
                              {t(`preview.checks.${check.key}`, {
                                defaultValue: check.key,
                              })}
                            </li>
                          ))}
                      </ul>
                    </dd>
                  </div>
                )}
              </dl>
              {preview.tags['og:image'] && (
                <img
                  src={preview.tags['og:image']}
                  alt={t('preview.fields.image')}
                  className="aspect-[1200/630] w-full rounded-card border border-line object-cover"
                />
              )}
            </div>
          </div>
        )}
      </div>

      {event?.mainImage?.url && (
        <div className="mb-6 rounded-card border border-line bg-surface/85 p-4 shadow-card backdrop-blur-glass">
          <h2 className="mb-3 text-sm font-semibold text-muted">
            {event?.entitlements?.features?.customQr ? t('poster.sectionTitleQr') : t('poster.sectionTitle')}
          </h2>
          <div className="max-w-md">
            <PosterDownload event={event} showPosition />
          </div>
        </div>
      )}

      <div className="mb-6 flex flex-wrap gap-2 border-b border-line">
        <button
          type="button"
          onClick={() => setTab('rsvp')}
          className={`-mb-px inline-flex min-h-[44px] items-center justify-center border-b-2 px-3 py-2.5 text-sm font-medium sm:px-4 ${
            tab === 'rsvp'
              ? 'border-gold text-gold'
              : 'border-transparent text-muted'
          }`}
        >
          <Users size={15} className="mr-1 inline" />
          RSVP ({rsvps.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('guestbook')}
          className={`-mb-px inline-flex min-h-[44px] items-center justify-center border-b-2 px-3 py-2.5 text-sm font-medium sm:px-4 ${
            tab === 'guestbook'
              ? 'border-gold text-gold'
              : 'border-transparent text-muted'
          }`}
        >
          <MessageSquare size={15} className="mr-1 inline" />
          Livre d&apos;or ({messages.length})
          {pendingCount > 0 && (
            <span className="ml-2 rounded-full bg-gold/10 px-2 py-0.5 text-xs font-semibold text-gold">
              {pendingCount}
            </span>
          )}
        </button>
      </div>

      {tab === 'rsvp' && (
        <section>
          <div className="mb-4 grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:grid-cols-3">
            {[
              { key: 'rsvpYes', label: 'Oui', color: 'text-success' },
              { key: 'rsvpMaybe', label: 'Peut-etre', color: 'text-gold' },
              { key: 'rsvpNo', label: 'Non', color: 'text-danger' },
            ].map((s) => (
              <div key={s.key} className="rounded-card border border-line bg-surface/85 p-4 text-center shadow-card backdrop-blur-glass">
                <p className={`text-2xl font-bold ${s.color}`}>{stats[s.key] ?? 0}</p>
                <p className="text-sm text-muted">{s.label}</p>
              </div>
            ))}
          </div>

          <div className="mb-3 flex justify-end">
            <button type="button" className="btn-outline w-full justify-center sm:w-auto" onClick={handleExport} disabled={!rsvps.length}>
              <Download size={15} /> Exporter CSV
            </button>
          </div>

          {rsvps.length === 0 ? (
            <p className="rounded-card border border-line bg-surface/85 p-8 text-center text-base text-muted shadow-card backdrop-blur-glass">
              Aucune confirmation pour le moment.
            </p>
          ) : (
            <>
              <div className="space-y-3 md:hidden">
                {rsvps.map((r) => (
                  <article key={r._id} className="min-w-0 rounded-card border border-line bg-surface/85 p-4 shadow-card backdrop-blur-glass">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-words font-medium text-ink">{r.name}</p>
                        <p className="mt-1 text-sm text-muted">{formatDate(r.createdAt)}</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-surface-solid/60 px-2.5 py-1 text-label text-muted">
                        {RESPONSE_LABELS[r.response] || r.response}
                      </span>
                    </div>
                    <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                      <div className="min-w-0">
                        <dt className="text-muted">Personnes</dt>
                        <dd className="text-ink">{r.guestsCount}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-muted">Contact</dt>
                        <dd className="break-words text-ink">{r.email || '-'}</dd>
                        {r.phone && <dd className="break-words text-muted">{r.phone}</dd>}
                      </div>
                      <div className="min-w-0 sm:col-span-2">
                        <dt className="text-muted">Message</dt>
                        <dd className="whitespace-pre-line break-words text-ink">{r.message || '-'}</dd>
                      </div>
                    </dl>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {r.hostResponse ? (
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            r.hostResponse === 'accepted'
                              ? 'bg-success/10 text-success'
                              : 'bg-danger/10 text-danger'
                          }`}
                        >
                          {HOST_RESPONSE_LABELS[r.hostResponse] || r.hostResponse}
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="btn-outline inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 text-success sm:flex-none"
                            disabled={busyId === r._id}
                            onClick={() => handleRespond(r._id, 'accepted')}
                          >
                            <Check size={15} /> Accepter
                          </button>
                          <button
                            type="button"
                            className="btn-outline inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 text-danger sm:flex-none"
                            disabled={busyId === r._id}
                            onClick={() => handleRespond(r._id, 'declined')}
                          >
                            <X size={15} /> Refuser
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                ))}
              </div>

              <div className="hidden overflow-x-auto rounded-card border border-line bg-surface/85 shadow-card backdrop-blur-glass md:block">
                <table className="w-full min-w-[860px] text-left text-sm">
                  <thead className="border-b border-line text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                    <tr>
                      <th className="px-4 py-3">Nom</th>
                      <th className="px-4 py-3">Reponse</th>
                      <th className="px-4 py-3">Pers.</th>
                      <th className="px-4 py-3">Contact</th>
                      <th className="px-4 py-3">Message</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Reponse hote</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rsvps.map((r) => (
                      <tr key={r._id} className="border-b border-line/60 last:border-0 align-top">
                        <td className="min-w-[140px] px-4 py-3 font-medium text-ink break-words">{r.name}</td>
                        <td className="px-4 py-3 whitespace-nowrap">{RESPONSE_LABELS[r.response] || r.response}</td>
                        <td className="px-4 py-3">{r.guestsCount}</td>
                        <td className="min-w-[180px] px-4 py-3 text-muted break-words">
                          <p>{r.email || '-'}</p>
                          {r.phone && <p className="text-xs break-all">{r.phone}</p>}
                        </td>
                        <td className="min-w-[180px] max-w-[260px] break-words px-4 py-3 text-muted">
                          {r.message || '-'}
                        </td>
                        <td className="px-4 py-3 text-muted whitespace-nowrap">{formatDate(r.createdAt)}</td>
                        <td className="px-4 py-3">
                          {r.hostResponse ? (
                            <span
                              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                r.hostResponse === 'accepted'
                                  ? 'bg-success/10 text-success'
                                  : 'bg-danger/10 text-danger'
                              }`}
                            >
                              {HOST_RESPONSE_LABELS[r.hostResponse] || r.hostResponse}
                            </span>
                          ) : (
                            <div className="flex gap-1">
                              <button
                                type="button"
                                className="btn-outline inline-flex min-h-[44px] min-w-[44px] items-center justify-center p-0 text-success"
                                title="Accepter"
                                disabled={busyId === r._id}
                                onClick={() => handleRespond(r._id, 'accepted')}
                              >
                                <Check size={15} />
                              </button>
                              <button
                                type="button"
                                className="btn-outline inline-flex min-h-[44px] min-w-[44px] items-center justify-center p-0 text-danger"
                                title="Refuser"
                                disabled={busyId === r._id}
                                onClick={() => handleRespond(r._id, 'declined')}
                              >
                                <X size={15} />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}

      {tab === 'guestbook' && (
        <section className="space-y-3">
          {messages.length === 0 ? (
            <p className="rounded-card border border-line bg-surface/85 p-8 text-center text-base text-muted shadow-card backdrop-blur-glass">
              Aucun message pour le moment.
            </p>
          ) : (
            messages.map((msg) => (
              <article key={msg._id} className="flex flex-col gap-3 rounded-card border border-line bg-surface/85 p-4 shadow-card backdrop-blur-glass sm:flex-row sm:items-start">
                {msg.photo?.url && (
                  <img src={msg.photo.url} alt="" className="h-14 w-14 rounded-lg object-cover" />
                )}
                <div className="w-full min-w-0 sm:flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{msg.authorName}</p>
                    <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_STYLES[msg.status]}`}>
                      {msg.status}
                    </span>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-base leading-relaxed text-ink/90">
                    {msg.message}
                  </p>
                  <p className="mt-1 text-sm text-muted">{formatDate(msg.createdAt)}</p>
                </div>
                <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:shrink-0">
                  {msg.status !== 'approved' && (
                    <button
                      type="button"
                      className="btn-outline inline-flex min-h-[44px] min-w-[44px] items-center justify-center p-0 text-success"
                      title="Approuver"
                      disabled={busyId === msg._id}
                      onClick={() => handleModerate(msg._id, 'approved')}
                    >
                      <Check size={15} />
                    </button>
                  )}
                  {msg.status !== 'rejected' && (
                    <button
                      type="button"
                      className="btn-outline inline-flex min-h-[44px] min-w-[44px] items-center justify-center p-0 text-gold"
                      title="Rejeter"
                      disabled={busyId === msg._id}
                      onClick={() => handleModerate(msg._id, 'rejected')}
                    >
                      <X size={15} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-outline inline-flex min-h-[44px] min-w-[44px] items-center justify-center p-0 text-danger"
                    title="Supprimer"
                    disabled={busyId === msg._id}
                    onClick={() => handleDeleteMessage(msg._id)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      )}
    </div>
  );
}

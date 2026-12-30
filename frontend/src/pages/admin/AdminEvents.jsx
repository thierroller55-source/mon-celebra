import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Loader2, Trash2, ExternalLink } from 'lucide-react';
import { adminService } from '../../services/admin.service.js';
import { getErrorMessage } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { EVENT_STATUS_LABELS } from '../../utils/constants.js';

export default function AdminEvents() {
  const toast = useToast();
  const [events, setEvents] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState(() => {
    const requested = searchParams.get('status');
    return requested && requested in EVENT_STATUS_LABELS ? requested : '';
  });
  const [trashed, setTrashed] = useState(() => searchParams.get('trashed') === 'true');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.events({
        page,
        limit: 10,
        search: search || undefined,
        status: status || undefined,
        trashed: trashed ? true : undefined,
      });
      setEvents(data.events);
      setPagination(data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, status, trashed, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDelete = async (event) => {
    const isTrashed = trashed || event.isDeleted;
    const message = isTrashed
      ? `Attention ! Suppression définitive de "${event.title}" et de toutes ses données ? Cette action est irréversible.`
      : `Déplacer "${event.title}" dans la corbeille ? L'organisateur pourra le restaurer pendant 30 jours.`;
    if (!window.confirm(message)) return;
    setBusyId(event._id);
    try {
      await adminService.deleteEvent(event._id, { permanent: isTrashed });
      setEvents((list) => list.filter((e) => e._id !== event._id));
      toast.success(isTrashed ? 'Evenement supprime definitivement.' : 'Evenement deplace dans la corbeille.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl min-w-0">
      <h1 className="mb-6 font-display text-3xl font-bold text-ink sm:text-4xl">Evenements</h1>

      <form
        className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          load();
        }}
      >
        <input
          className="input w-full sm:max-w-xs"
          placeholder="Rechercher un titre"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="input w-full sm:max-w-[220px]"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Tous les statuts</option>
          {Object.entries(EVENT_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <label className="inline-flex min-h-[44px] items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            className="h-5 w-5 accent-[var(--gold)]"
            checked={trashed}
            onChange={(e) => {
              setTrashed(e.target.checked);
              setPage(1);
            }}
          />
          Corbeille
        </label>
        <button type="submit" className="btn-outline w-full justify-center sm:w-auto">
          <Search size={15} /> Rechercher
        </button>
      </form>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted">
          <Loader2 className="animate-spin" size={20} /> Chargement...
        </div>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {events.map((event) => {
              const busy = busyId === event._id;
              return (
                <article key={event._id} className="min-w-0 rounded-card border border-line bg-surface/85 p-4 shadow-card backdrop-blur-glass">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-words font-medium text-ink">{event.title}</p>
                      <p className="mt-1 break-words text-sm text-muted">
                        {event.ownerId ? `${event.ownerId.firstName} ${event.ownerId.lastName}` : '-'}
                      </p>
                    </div>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      {event.isDeleted && (
                        <span className="rounded-full bg-danger/10 px-2.5 py-1 text-label font-semibold text-danger">
                          Corbeille
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-1 text-label ${
                          event.status === 'published' ? 'bg-success/10 text-success' : 'bg-surface-solid/60 text-muted'
                        }`}
                      >
                        {EVENT_STATUS_LABELS[event.status] || event.status}
                      </span>
                    </span>
                  </div>
                  <dl className="mt-3 grid grid-cols-1 gap-x-3 gap-y-2 text-sm min-[360px]:grid-cols-2">
                    <div className="min-w-0">
                      <dt className="text-muted">Categorie</dt>
                      <dd className="break-words capitalize text-ink">{event.category}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-muted">RSVP</dt>
                      <dd className="break-words text-ink">{event.stats?.rsvpYes ?? 0} oui / {event.stats?.rsvpMaybe ?? 0} ?</dd>
                    </div>
                  </dl>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {event.status === 'published' && !event.isDeleted && (
                      <Link
                        to={`/e/${event.slug}`}
                        target="_blank"
                        className="btn-outline min-h-[44px] flex-1 justify-center px-3"
                        title="Voir"
                      >
                        <ExternalLink size={15} />
                        <span>Voir</span>
                      </Link>
                    )}
                    <button
                      type="button"
                      className="btn-outline min-h-[44px] flex-1 justify-center px-3 text-danger"
                      title="Supprimer"
                      disabled={busy}
                      onClick={() => handleDelete(event)}
                    >
                      <Trash2 size={15} />
                      <span>Supprimer</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="hidden overflow-x-auto rounded-card border border-line bg-surface/85 shadow-card backdrop-blur-glass md:block">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-line text-sm font-semibold uppercase tracking-[0.12em] text-muted">
                <tr>
                  <th className="px-4 py-3">Titre</th>
                  <th className="px-4 py-3">Organisateur</th>
                  <th className="px-4 py-3">Categorie</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3">RSVP</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event._id} className="border-b border-line/60 last:border-0">
                    <td className="max-w-[220px] break-words px-4 py-3 font-medium text-ink">{event.title}</td>
                    <td className="max-w-[180px] break-words px-4 py-3 text-muted">
                      {event.ownerId
                        ? `${event.ownerId.firstName} ${event.ownerId.lastName}`
                        : '-'}
                    </td>
                    <td className="px-4 py-3 capitalize text-muted">{event.category}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1">
                        {event.isDeleted && (
                          <span className="w-fit rounded-full bg-danger/10 px-2.5 py-1 text-label font-semibold text-danger">
                            Corbeille
                          </span>
                        )}
                        <span
                          className={`w-fit rounded-full px-2.5 py-1 text-label ${
                            event.status === 'published'
                              ? 'bg-success/10 text-success'
                              : 'bg-surface-solid/60 text-muted'
                          }`}
                        >
                          {EVENT_STATUS_LABELS[event.status] || event.status}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {event.stats?.rsvpYes ?? 0} oui / {event.stats?.rsvpMaybe ?? 0} ?
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        {event.status === 'published' && !event.isDeleted && (
                          <Link
                            to={`/e/${event.slug}`}
                            target="_blank"
                            className="btn-outline inline-flex min-h-[44px] min-w-[44px] items-center justify-center p-0"
                            title="Voir"
                          >
                            <ExternalLink size={15} />
                          </Link>
                        )}
                        <button
                          type="button"
                          className="btn-outline inline-flex min-h-[44px] min-w-[44px] items-center justify-center p-0 text-danger"
                          title="Supprimer"
                          disabled={busyId === event._id}
                          onClick={() => handleDelete(event)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {pagination.pages > 1 && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-sm">
          <button type="button" className="btn-outline min-h-[44px]" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Precedent
          </button>
          <span className="text-muted">
            Page {pagination.page} / {pagination.pages}
          </span>
          <button type="button" className="btn-outline min-h-[44px]" disabled={page >= pagination.pages} onClick={() => setPage((p) => p + 1)}>
            Suivant
          </button>
        </div>
      )}
    </div>
  );
}

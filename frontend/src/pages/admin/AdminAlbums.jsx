import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Loader2, Search, Trash2 } from 'lucide-react';
import { adminService } from '../../services/admin.service.js';
import { getErrorMessage } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDate } from '../../lib/date.js';

export default function AdminAlbums() {
  const toast = useToast();
  const [albums, setAlbums] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [active, setActive] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.albums({
        page,
        limit: 10,
        search: search || undefined,
        active: active || undefined,
      });
      setAlbums(data.albums || []);
      setPagination(data.pagination || { page: 1, pages: 1, total: 0 });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, active, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggle = async (album) => {
    setBusyId(album._id);
    try {
      const updated = await adminService.setAlbumActive(album._id, !album.isActive);
      setAlbums((list) => list.map((item) => (item._id === album._id ? { ...item, ...updated } : item)));
      toast.success(updated.isActive ? 'Album réactivé.' : 'Album désactivé.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (album) => {
    if (!window.confirm(`Supprimer l’album « ${album.name} » et toutes ses photos ?`)) return;
    setBusyId(album._id);
    try {
      await adminService.deleteAlbum(album._id);
      setAlbums((list) => list.filter((item) => item._id !== album._id));
      toast.success('Album supprimé.');
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const ownerName = (album) =>
    [album.ownerId?.firstName, album.ownerId?.lastName].filter(Boolean).join(' ') || '-';

  return (
    <div className="mx-auto w-full max-w-6xl min-w-0">
      <h1 className="mb-6 font-display text-3xl font-bold text-ink sm:text-4xl">Albums photo</h1>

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
          placeholder="Rechercher un album, un propriétaire..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="input w-full sm:max-w-[200px]"
          value={active}
          onChange={(e) => {
            setActive(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Tous les états</option>
          <option value="true">Actifs</option>
          <option value="false">Désactivés</option>
        </select>
        <button type="submit" className="btn-outline w-full justify-center sm:w-auto">
          <Search size={15} /> Rechercher
        </button>
      </form>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted">
          <Loader2 className="animate-spin" size={20} /> Chargement...
        </div>
      ) : albums.length === 0 ? (
        <p className="py-12 text-center text-body text-muted">Aucun album trouvé.</p>
      ) : (
        <>
          {/* Cartes mobile/tablette */}
          <div className="space-y-3 lg:hidden">
            {albums.map((album) => {
              const busy = busyId === album._id;
              const cover = album.coverPhoto?.url || album.photos?.[0]?.url;
              return (
                <article key={album._id} className="min-w-0 rounded-card border border-line bg-surface/85 p-4 shadow-card">
                  <div className="flex items-start gap-3">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-surface-solid">
                      {cover ? <img src={cover} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-muted">📷</div>}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-semibold text-ink">{album.name}</p>
                      <p className="break-words text-sm text-muted">{ownerName(album)} · {album.ownerId?.email || '-'}</p>
                      <p className="mt-1 text-sm text-muted">
                        {album.photoCount || 0} / {album.photoLimit || '-'} photos ·{' '}
                        <span className="capitalize">{album.ownerPlan === 'event_pass' ? 'Pass Événement' : album.ownerPlan || '-'}</span>
                      </p>
                      <p className="text-xs text-muted">
                        {album.date ? formatDate(album.date) : 'Sans date'} · {album.isActive ? 'Actif' : 'Désactivé'}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <a href={`/album/${album.slug}`} target="_blank" rel="noopener noreferrer" className="btn-outline min-h-[44px] flex-1 justify-center px-3 text-sm">
                      <ExternalLink size={15} /> Voir
                    </a>
                    <button type="button" disabled={busy} onClick={() => handleToggle(album)} className="btn-outline min-h-[44px] flex-1 justify-center px-3 text-sm">
                      {album.isActive ? 'Désactiver' : 'Réactiver'}
                    </button>
                    <button type="button" disabled={busy} onClick={() => handleDelete(album)} className="btn-outline min-h-[44px] px-3 text-sm text-danger">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Tableau desktop */}
          <div className="hidden overflow-x-auto rounded-card border border-line bg-surface/85 shadow-card lg:block">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3">Album</th>
                  <th className="px-4 py-3">Propriétaire</th>
                  <th className="px-4 py-3">Photos</th>
                  <th className="px-4 py-3">Forfait</th>
                  <th className="px-4 py-3">État</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {albums.map((album) => {
                  const busy = busyId === album._id;
                  const cover = album.coverPhoto?.url || album.photos?.[0]?.url;
                  return (
                    <tr key={album._id} className="align-middle">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-surface-solid">
                            {cover ? <img src={cover} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-muted">📷</div>}
                          </div>
                          <div className="min-w-0">
                            <p className="max-w-[220px] truncate font-medium text-ink">{album.name}</p>
                            <p className="text-xs text-muted">{album.date ? formatDate(album.date) : 'Sans date'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="break-words text-ink">{ownerName(album)}</p>
                        <p className="break-words text-xs text-muted">{album.ownerId?.email || '-'}</p>
                      </td>
                      <td className="px-4 py-3 text-ink">{album.photoCount || 0} / {album.photoLimit || '-'}</td>
                      <td className="px-4 py-3 capitalize text-ink">
                        {album.ownerPlan === 'event_pass' ? 'Pass Événement' : album.ownerPlan || '-'}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-1 text-xs ${album.isActive ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`}>
                          {album.isActive ? 'Actif' : 'Désactivé'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <a href={`/album/${album.slug}`} target="_blank" rel="noopener noreferrer" className="btn-outline min-h-[40px] px-2.5 text-xs" title="Voir">
                            <ExternalLink size={15} />
                          </a>
                          <button type="button" disabled={busy} onClick={() => handleToggle(album)} className="btn-outline min-h-[40px] px-3 text-xs">
                            {album.isActive ? 'Désactiver' : 'Réactiver'}
                          </button>
                          <button type="button" disabled={busy} onClick={() => handleDelete(album)} className="btn-outline min-h-[40px] px-2.5 text-xs text-danger" title="Supprimer">
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pagination.pages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-3 text-sm text-muted">
              <button type="button" className="btn-outline min-h-[40px] px-3" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Précédent
              </button>
              <span>Page {pagination.page} / {pagination.pages} ({pagination.total} albums)</span>
              <button type="button" className="btn-outline min-h-[40px] px-3" disabled={page >= pagination.pages} onClick={() => setPage((p) => p + 1)}>
                Suivant
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Search, Loader2, Ban, CheckCircle2, Trash2, Crown } from 'lucide-react';
import { adminService } from '../../services/admin.service.js';
import { getErrorMessage } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useAuth } from '../../hooks/useAuth.js';

function isProActive(user) {
  if (user?.plan !== 'pro') return false;
  return !user.proUntil || new Date(user.proUntil).getTime() > Date.now();
}

export default function AdminUsers() {
  const toast = useToast();
  const { user: current } = useAuth();
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.users({ page, search: search || undefined, limit: 10 });
      setUsers(data.users);
      setPagination(data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggle = async (u) => {
    setBusyId(u._id);
    try {
      const updated = u.isActive
        ? await adminService.blockUser(u._id)
        : await adminService.unblockUser(u._id);
      setUsers((list) => list.map((x) => (x._id === updated._id ? updated : x)));
      toast.success(updated.isActive ? 'Utilisateur reactive.' : 'Utilisateur bloque.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handlePlan = async (u) => {
    const premium = isProActive(u);
    setBusyId(u._id);
    try {
      const updated = await adminService.updateUserPlan(u._id, {
        plan: premium ? 'free' : 'pro',
      });
      setUsers((list) => list.map((x) => (x._id === updated._id ? updated : x)));
      toast.success(premium ? 'Compte repasse en gratuit.' : 'Compte passe en Pro.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (u) => {
    if (!window.confirm(`Supprimer ${u.email} et toutes ses donnees ?`)) return;
    setBusyId(u._id);
    try {
      await adminService.deleteUser(u._id);
      setUsers((list) => list.filter((x) => x._id !== u._id));
      toast.success('Utilisateur supprime.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl min-w-0">
      <h1 className="mb-6 font-display text-3xl font-bold text-ink sm:text-4xl">Utilisateurs</h1>

      <form
        className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          load();
        }}
      >
        <input
          className="input w-full sm:max-w-xs"
          placeholder="Rechercher par nom ou email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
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
            {users.map((u) => {
              const premium = isProActive(u);
              const busy = busyId === u._id;
              const self = u._id === current?._id;
              return (
                <article key={u._id} className="min-w-0 rounded-card border border-line bg-surface/85 p-4 shadow-card backdrop-blur-glass">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-words font-medium text-ink">{u.firstName} {u.lastName}</p>
                      <p className="mt-1 break-words text-sm text-muted">{u.email}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-label ${
                        u.role === 'admin' ? 'bg-gold/10 text-gold' : 'bg-surface-solid/60 text-muted'
                      }`}
                    >
                      {u.role}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className={`rounded-full px-2.5 py-1 text-label ${premium ? 'bg-gold/10 text-gold' : 'bg-surface-solid/60 text-muted'}`}>
                      {premium ? 'Pro' : 'Gratuit'}
                    </span>
                    <span className={`rounded-full px-2.5 py-1 text-label ${u.isActive ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`}>
                      {u.isActive ? 'actif' : 'bloque'}
                    </span>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={`btn-outline min-h-[44px] flex-1 justify-center px-3 ${premium ? 'text-muted' : 'text-gold'}`}
                      title={premium ? 'Repasser en gratuit' : 'Passer en Pro'}
                      disabled={busy}
                      onClick={() => handlePlan(u)}
                    >
                      <Crown size={15} />
                      <span>{premium ? 'Gratuit' : 'Passer Pro'}</span>
                    </button>
                    <button
                      type="button"
                      className={`btn-outline min-h-[44px] flex-1 justify-center px-3 ${u.isActive ? 'text-gold' : 'text-success'}`}
                      title={u.isActive ? 'Bloquer' : 'Reactiver'}
                      disabled={busy || self}
                      onClick={() => handleToggle(u)}
                    >
                      {u.isActive ? <Ban size={15} /> : <CheckCircle2 size={15} />}
                      <span>{u.isActive ? 'Bloquer' : 'Reactiver'}</span>
                    </button>
                    <button
                      type="button"
                      className="btn-outline min-h-[44px] justify-center px-3 text-danger"
                      title="Supprimer"
                      disabled={busy || self}
                      onClick={() => handleDelete(u)}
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
                  <th className="px-4 py-3">Nom</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Formule</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id} className="border-b border-line/60 last:border-0">
                    <td className="px-4 py-3 font-medium text-ink">
                      {u.firstName} {u.lastName}
                    </td>
                    <td className="max-w-[260px] break-words px-4 py-3 text-muted">{u.email}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-label ${
                          u.role === 'admin'
                            ? 'bg-gold/10 text-gold'
                            : 'bg-surface-solid/60 text-muted'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-label ${
                          isProActive(u)
                            ? 'bg-gold/10 text-gold'
                            : 'bg-surface-solid/60 text-muted'
                        }`}
                      >
                        {isProActive(u) ? 'Pro' : 'Gratuit'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-label ${
                          u.isActive ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'
                        }`}
                      >
                        {u.isActive ? 'actif' : 'bloque'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          className={`btn-outline inline-flex min-h-[44px] min-w-[44px] items-center justify-center p-0 ${
                            isProActive(u) ? 'text-muted' : 'text-gold'
                          }`}
                          title={isProActive(u) ? 'Repasser en gratuit' : 'Passer en Pro'}
                          disabled={busyId === u._id}
                          onClick={() => handlePlan(u)}
                        >
                          <Crown size={15} />
                        </button>
                        <button
                          type="button"
                          className={`btn-outline inline-flex min-h-[44px] min-w-[44px] items-center justify-center p-0 ${u.isActive ? 'text-gold' : 'text-success'}`}
                          title={u.isActive ? 'Bloquer' : 'Reactiver'}
                          disabled={busyId === u._id || u._id === current?._id}
                          onClick={() => handleToggle(u)}
                        >
                          {u.isActive ? <Ban size={15} /> : <CheckCircle2 size={15} />}
                        </button>
                        <button
                          type="button"
                          className="btn-outline inline-flex min-h-[44px] min-w-[44px] items-center justify-center p-0 text-danger"
                          title="Supprimer"
                          disabled={busyId === u._id || u._id === current?._id}
                          onClick={() => handleDelete(u)}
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
          <button
            type="button"
            className="btn-outline min-h-[44px]"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Precedent
          </button>
          <span className="text-muted">
            Page {pagination.page} / {pagination.pages}
          </span>
          <button
            type="button"
            className="btn-outline min-h-[44px]"
            disabled={page >= pagination.pages}
            onClick={() => setPage((p) => p + 1)}
          >
            Suivant
          </button>
        </div>
      )}
    </div>
  );
}

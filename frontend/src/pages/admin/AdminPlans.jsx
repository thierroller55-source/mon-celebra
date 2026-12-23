import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, XCircle, Ban, Search, Loader2 } from 'lucide-react';
import { adminService } from '../../services/admin.service.js';
import { getErrorMessage } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

export default function AdminPlans() {
  const toast = useToast();
  const [requests, setRequests] = useState([]);
  const [status, setStatus] = useState('pending');
  const [planRequested, setPlanRequested] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [activateForm, setActivateForm] = useState({ userId: '', planRequested: 'pro', durationMonths: 12, note: '' });
  const [deactivateForm, setDeactivateForm] = useState({ userId: '', eventId: '', note: '' });
  const [audits, setAudits] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.plansRequests({ status: status || undefined, planRequested: planRequested || undefined });
      setRequests(data);
      const auditsData = await adminService.planAudits({});
      setAudits(auditsData);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [status, planRequested, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDecide = async (id, action) => {
    setBusyId(id);
    try {
      await adminService.decidePlanRequest(id, { action, durationMonths: action === 'approve' ? 12 : undefined });
      toast.success(action === 'approve' ? 'Demande approuvée.' : 'Demande refusée.');
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleActivate = async (e) => {
    e.preventDefault();
    try {
      await adminService.activatePlan(activateForm);
      toast.success('Plan activé.');
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDeactivate = async (e) => {
    e.preventDefault();
    try {
      await adminService.deactivatePlan(deactivateForm);
      toast.success('Plan désactivé.');
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <h1 className="font-display text-4xl font-bold text-ink">Plans & demandes</h1>

      <div className="rounded-card border border-line bg-surface/85 shadow-card backdrop-blur-glass p-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <select className="input w-full sm:max-w-xs" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="pending">En attente</option>
          <option value="approved">Approuvées</option>
          <option value="rejected">Refusées</option>
          <option value="">Toutes</option>
        </select>
        <select className="input w-full sm:max-w-xs" value={planRequested} onChange={(e) => setPlanRequested(e.target.value)}>
          <option value="">Toutes les offres</option>
          <option value="event_pass">Pass Événement</option>
          <option value="pro">Pro</option>
        </select>
        <button className="btn-outline w-full justify-center sm:w-auto" onClick={load}><Search size={15} /> Actualiser</button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted">
          <Loader2 className="animate-spin" size={20} /> Chargement...
        </div>
      ) : requests.length === 0 ? (
        <p className="rounded-card border border-line bg-surface/85 p-8 text-center text-muted shadow-card backdrop-blur-glass">Aucune demande</p>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {requests.map((r) => (
              <article key={r._id} className="min-w-0 rounded-card border border-line bg-surface/85 p-4 shadow-card backdrop-blur-glass">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words font-medium text-ink">{r.userId?.firstName} {r.userId?.lastName}</p>
                    <p className="break-words text-sm text-muted">{r.userId?.email || '-'}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-surface-solid/60 px-2.5 py-1 text-label text-muted">{r.status}</span>
                </div>
                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <div className="min-w-0"><dt className="text-muted">Référence</dt><dd className="break-all font-mono text-xs text-ink">{r.reference}</dd></div>
                  <div className="min-w-0"><dt className="text-muted">Offre</dt><dd className="text-ink">{r.planRequested === 'pro' ? 'Pro' : 'Pass Événement'}</dd></div>
                  <div className="min-w-0"><dt className="text-muted">Événement</dt><dd className="break-words text-ink">{r.eventId?.title || '-'}</dd></div>
                  <div className="min-w-0"><dt className="text-muted">Téléphone / Réf. tx</dt><dd className="break-words text-ink">{r.payerPhone || '-'}</dd><dd className="break-all text-xs text-muted">{r.transactionRef || '-'}</dd></div>
                </dl>
                {r.status === 'pending' && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button className="btn-outline inline-flex min-h-[44px] w-full items-center justify-center gap-2 text-success sm:w-auto sm:flex-1" disabled={busyId===r._id} onClick={()=>handleDecide(r._id,'approve')}><CheckCircle2 size={15}/>Approuver</button>
                    <button className="btn-outline inline-flex min-h-[44px] w-full items-center justify-center gap-2 text-danger sm:w-auto sm:flex-1" disabled={busyId===r._id} onClick={()=>handleDecide(r._id,'reject')}><XCircle size={15}/>Refuser</button>
                    <button className="btn-outline inline-flex min-h-[44px] w-full items-center justify-center gap-2 text-gold sm:w-auto sm:flex-1" disabled={busyId===r._id} onClick={()=>handleDecide(r._id,'deactivate')}><Ban size={15}/>Désactiver</button>
                  </div>
                )}
              </article>
            ))}
          </div>

          <div className="hidden overflow-x-auto rounded-card border border-line bg-surface/85 shadow-card backdrop-blur-glass md:block">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="border-b border-line text-sm font-semibold uppercase tracking-[0.12em] text-muted">
                <tr>
                  <th className="px-4 py-3">Référence</th>
                  <th className="px-4 py-3">Utilisateur</th>
                  <th className="px-4 py-3">Offre</th>
                  <th className="px-4 py-3">Événement</th>
                  <th className="px-4 py-3">Téléphone / Réf. tx</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r._id} className="border-b border-line/60 last:border-0 align-top">
                    <td className="px-4 py-3 font-mono text-xs break-all">{r.reference}</td>
                    <td className="px-4 py-3 min-w-[180px] break-words">{r.userId?.firstName} {r.userId?.lastName}<br/><span className="text-sm text-muted break-all">{r.userId?.email}</span></td>
                    <td className="px-4 py-3 whitespace-nowrap">{r.planRequested === 'pro' ? 'Pro' : 'Pass Événement'}</td>
                    <td className="px-4 py-3 min-w-[140px] break-words">{r.eventId?.title || '-'}</td>
                    <td className="px-4 py-3 text-xs break-words">{r.payerPhone || '-'}<br/>{r.transactionRef || '-'}</td>
                    <td className="px-4 py-3">{r.status}</td>
                    <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                      {r.status === 'pending' && (
                        <>
                          <button className="btn-outline inline-flex min-h-[44px] min-w-[44px] items-center justify-center p-0 text-success" disabled={busyId===r._id} onClick={()=>handleDecide(r._id,'approve')}><CheckCircle2 size={15}/></button>
                          <button className="btn-outline inline-flex min-h-[44px] min-w-[44px] items-center justify-center p-0 text-danger" disabled={busyId===r._id} onClick={()=>handleDecide(r._id,'reject')}><XCircle size={15}/></button>
                          <button className="btn-outline inline-flex min-h-[44px] min-w-[44px] items-center justify-center p-0 text-gold" disabled={busyId===r._id} onClick={()=>handleDecide(r._id,'deactivate')}><Ban size={15}/></button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        <form onSubmit={handleActivate} className="rounded-card border border-line bg-surface/85 shadow-card backdrop-blur-glass p-4 space-y-3">
          <h2 className="text-xl font-semibold text-ink">Activer un plan sans demande</h2>
          <input className="input" placeholder="User ID" value={activateForm.userId} onChange={(e)=>setActivateForm({...activateForm,userId:e.target.value})} required />
          <input className="input" placeholder="Event ID (si Pass Événement)" value={activateForm.eventId||''} onChange={(e)=>setActivateForm({...activateForm,eventId:e.target.value})} />
          <select className="input" value={activateForm.planRequested} onChange={(e)=>setActivateForm({...activateForm,planRequested:e.target.value})}>
            <option value="pro">Pro</option>
            <option value="event_pass">Pass Événement</option>
          </select>
          <input className="input" type="number" placeholder="Durée en mois (ex. 12)" value={activateForm.durationMonths} onChange={(e)=>setActivateForm({...activateForm,durationMonths:Number(e.target.value)})} />
          <input className="input" placeholder="Note" value={activateForm.note} onChange={(e)=>setActivateForm({...activateForm,note:e.target.value})} />
          <button className="btn-primary">Activer</button>
        </form>

        <form onSubmit={handleDeactivate} className="rounded-card border border-line bg-surface/85 shadow-card backdrop-blur-glass p-4 space-y-3">
          <h2 className="text-xl font-semibold text-ink">Désactiver un plan</h2>
          <input className="input" placeholder="User ID" value={deactivateForm.userId} onChange={(e)=>setDeactivateForm({...deactivateForm,userId:e.target.value})} required />
          <input className="input" placeholder="Event ID (si Pass Événement)" value={deactivateForm.eventId} onChange={(e)=>setDeactivateForm({...deactivateForm,eventId:e.target.value})} />
          <input className="input" placeholder="Note" value={deactivateForm.note} onChange={(e)=>setDeactivateForm({...deactivateForm,note:e.target.value})} />
          <button className="btn-outline">Désactiver</button>
        </form>
      </div>

      <div className="rounded-card border border-line bg-surface/85 shadow-card backdrop-blur-glass p-4">
        <h2 className="mb-3 text-xl font-semibold text-ink">Journal d&apos;audit</h2>
        {audits.length === 0 ? (
          <p className="text-sm text-muted">Aucune action enregistree.</p>
        ) : (
          <>
            <div className="space-y-3 md:hidden">
              {audits.map((a) => (
                <article key={a._id} className="min-w-0 rounded-card border border-line bg-glass p-3 text-sm">
                  <p className="text-xs text-muted">{a.createdAt ? new Date(a.createdAt).toLocaleString() : '-'}</p>
                  <dl className="mt-2 grid gap-1.5">
                    <div className="min-w-0"><dt className="text-xs text-muted">Admin</dt><dd className="break-all text-ink">{a.adminId?.email || '-'}</dd></div>
                    <div className="min-w-0"><dt className="text-xs text-muted">Cible</dt><dd className="break-all text-ink">{a.targetUserId?.email || '-'}</dd></div>
                    <div className="min-w-0"><dt className="text-xs text-muted">Événement</dt><dd className="break-words text-ink">{a.eventId?.title || '-'}</dd></div>
                    <div className="min-w-0"><dt className="text-xs text-muted">Raison</dt><dd className="break-words text-ink">{a.reason || '-'}</dd></div>
                  </dl>
                </article>
              ))}
            </div>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-line text-sm font-semibold uppercase tracking-[0.12em] text-muted">
                  <tr>
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Admin</th>
                    <th className="px-3 py-2">Cible</th>
                    <th className="px-3 py-2">Événement</th>
                    <th className="px-3 py-2">Raison</th>
                  </tr>
                </thead>
                <tbody>
                  {audits.map((a) => (
                    <tr key={a._id} className="border-b border-line/60 last:border-0 align-top">
                      <td className="px-3 py-2 text-xs whitespace-nowrap">{a.createdAt ? new Date(a.createdAt).toLocaleString() : '-'}</td>
                      <td className="px-3 py-2 text-xs break-all">{a.adminId?.email || '-'}</td>
                      <td className="px-3 py-2 text-xs break-all">{a.targetUserId?.email || '-'}</td>
                      <td className="px-3 py-2 text-xs break-words">{a.eventId?.title || '-'}</td>
                      <td className="px-3 py-2 text-xs break-words">{a.reason || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

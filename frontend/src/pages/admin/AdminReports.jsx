import { useCallback, useEffect, useState } from 'react';
import { Loader2, Check } from 'lucide-react';
import { adminService } from '../../services/admin.service.js';
import { getErrorMessage } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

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

export default function AdminReports() {
  const toast = useToast();
  const [reports, setReports] = useState([]);
  const [status, setStatus] = useState('open');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.reports({ status: status || undefined });
      setReports(data.reports);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [status, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleResolve = async (report) => {
    setBusyId(report._id);
    try {
      await adminService.updateReport(report._id, 'closed');
      setReports((list) => list.filter((r) => r._id !== report._id));
      toast.success('Signalement traite.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-4xl font-bold text-ink">Signalements</h1>
        <select className="input max-w-[200px]" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="open">Ouverts</option>
          <option value="closed">Traites</option>
          <option value="">Tous</option>
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted">
          <Loader2 className="animate-spin" size={20} /> Chargement...
        </div>
      ) : reports.length === 0 ? (
        <p className="rounded-card border border-line bg-surface/85 p-8 text-center text-base text-muted shadow-card backdrop-blur-glass">
          Aucun signalement.
        </p>
      ) : (
        <div className="space-y-3">
          {reports.map((report) => (
            <article key={report._id} className="rounded-card border border-line bg-surface/85 p-4 shadow-card backdrop-blur-glass">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <p className="break-words text-lg font-semibold text-ink">
                    {report.eventId?.title || 'Evenement supprime'}
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    {report.reporterEmail || 'Anonyme'} · {formatDate(report.createdAt)}
                  </p>
                  <p className="mt-3 whitespace-pre-line text-base leading-relaxed text-ink/90">
                    {report.reason}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                  <span
                    className={`rounded-full border border-line px-2.5 py-1 text-label font-semibold ${
                      report.status === 'open'
                        ? 'bg-gold/10 text-gold'
                        : 'bg-success/10 text-success'
                    }`}
                  >
                    {report.status}
                  </span>
                  {report.status === 'open' && (
                    <button
                      type="button"
                      className="btn-outline inline-flex min-h-[44px] min-w-[44px] items-center justify-center p-0 text-success"
                      title="Marquer comme traite"
                      disabled={busyId === report._id}
                      onClick={() => handleResolve(report)}
                    >
                      <Check size={15} />
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

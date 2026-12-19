import { useState } from 'react';
import { Flag } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { publicService } from '../../services/public.service.js';
import { getErrorMessage } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import GlassCard from '../design-system/GlassCard.jsx';

export default function ReportButton({ eventId }) {
  const toast = useToast();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (reason.trim().length < 5) {
      toast.error(t('report.validation'));
      return;
    }
    setSending(true);
    try {
      await publicService.report({
        eventId,
        reason: reason.trim(),
        reporterEmail: email.trim() || undefined,
      });
      toast.success(t('report.success'));
      setOpen(false);
      setReason('');
      setEmail('');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  if (!open) {
    return (
      <div className="mt-8 text-center">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="btn-quiet font-ui text-label font-semibold uppercase tracking-label text-muted"
        >
          <Flag size={18} />
          {t('report.trigger')}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto mt-8 max-w-md">
      <GlassCard as="form" className="space-y-4 p-6" onSubmit={handleSubmit}>
        <p className="text-center font-heading text-2xl font-bold text-ink">
          {t('report.title')}
        </p>
        <div>
          <label htmlFor="report-reason" className="label">{t('report.reason')}</label>
          <textarea
            id="report-reason"
            className="input min-h-[96px]"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
          />
        </div>
        <div>
          <label htmlFor="report-email" className="label">{t('report.email')}</label>
          <input
            id="report-email"
            type="email"
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" className="btn-outline" onClick={() => setOpen(false)}>
            {t('report.cancel')}
          </button>
          <button type="submit" className="btn-primary" disabled={sending}>
            {sending ? t('report.sending') : t('report.send')}
          </button>
        </div>
      </GlassCard>
    </div>
  );
}

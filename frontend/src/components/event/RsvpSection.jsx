import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Loader2, CheckCircle2, Lock, Clock, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { publicService } from '../../services/public.service.js';
import { getErrorMessage } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useLocalePath } from '../../context/LocaleContext.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import GlassCard from '../design-system/GlassCard.jsx';

const initialForm = { guestsCount: 1, response: 'yes', message: '' };

const RESPONSE_STYLES = {
  accepted: { icon: CheckCircle2, tone: 'border-success/40 bg-success/10 text-success' },
  declined: { icon: XCircle, tone: 'border-danger/40 bg-danger/10 text-danger' },
};

export default function RsvpSection({ slug, stats = {} }) {
  const toast = useToast();
  const { t } = useTranslation();
  const { user } = useAuth();
  const location = useLocation();
  const lp = useLocalePath();

  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [myRsvp, setMyRsvp] = useState(null);
  const [loaded, setLoaded] = useState(false);

  const isRealAccount = Boolean(user) && !user.isGuest;

  useEffect(() => {
    let active = true;
    if (!isRealAccount) {
      setLoaded(true);
      return undefined;
    }
    publicService
      .myRsvp(slug)
      .then((r) => active && setMyRsvp(r || null))
      .catch(() => {})
      .finally(() => active && setLoaded(true));
    return () => {
      active = false;
    };
  }, [slug, isRealAccount]);

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const rsvp = await publicService.rsvp(slug, {
        guestsCount: Number(form.guestsCount) || 1,
        response: form.response,
        message: form.message.trim() || undefined,
      });
      setMyRsvp(rsvp);
      toast.success(t('rsvp.thanks'));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const redirect = encodeURIComponent(location.pathname + location.search);

  return (
    <GlassCard as="section" className="p-6 sm:p-8" id="rsvp">
      <h2 className="text-center font-heading text-2xl font-bold text-ink sm:text-3xl">
        {t('rsvp.title')}
      </h2>
      <p className="mt-2 text-center text-body text-muted">{t('rsvp.subtitle')}</p>

      <div className="mb-6 mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
        <span className="inline-flex min-h-[44px] items-center gap-2 text-body text-success">
          <CheckCircle2 size={18} /> {stats.rsvpYes ?? 0} {t('rsvp.yes')}
        </span>
        <span className="inline-flex min-h-[44px] items-center gap-2 text-body text-muted">
          <Clock size={18} /> {stats.rsvpMaybe ?? 0} {t('rsvp.maybe')}
        </span>
        <span className="inline-flex min-h-[44px] items-center gap-2 text-body text-muted">
          <XCircle size={18} /> {stats.rsvpNo ?? 0} {t('rsvp.no')}
        </span>
      </div>

      {!isRealAccount ? (
        <div className="flex flex-col items-center gap-4 rounded-card border border-gold/40 bg-gold/10 px-4 py-6 text-center">
          <Lock className="text-gold" size={26} />
          <p className="text-body text-muted">{t('rsvp.accountRequired')}</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link to={`${lp('/connexion')}?redirect=${redirect}`} className="btn-primary">
              {t('rsvp.login')}
            </Link>
            <Link to={`${lp('/inscription')}?redirect=${redirect}`} className="btn-outline">
              {t('rsvp.createAccount')}
            </Link>
          </div>
        </div>
      ) : !loaded ? (
        <div className="flex justify-center py-8 text-gold">
          <Loader2 className="animate-spin" size={28} />
        </div>
      ) : myRsvp ? (
        <div className="space-y-5">
          <div className="rounded-card border border-success/40 bg-success/10 p-5 text-success">
            <p className="text-body font-semibold">
              {t('rsvp.youResponded', {
                response: t(`rsvp.${myRsvp.response}`),
              })}
            </p>
            {myRsvp.guestsCount > 1 && (
              <p className="mt-1 text-body">
                {t('rsvp.guestCountValue', { count: myRsvp.guestsCount })}
              </p>
            )}
          </div>

          <HostResponse rsvp={myRsvp} />

          <details>
            <summary className="inline-flex min-h-[44px] cursor-pointer items-center font-ui text-label font-semibold uppercase tracking-label text-gold">
              {t('rsvp.updateResponse')}
            </summary>
            <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
              <RsvpFields form={form} onChange={handleChange} submitting={submitting} t={t} />
            </form>
          </details>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="rounded-card border border-line bg-glass p-4">
            <p className="text-body font-semibold text-ink">{user.fullName}</p>
            <p className="text-body text-muted">
              {user.email}
              {user.phone ? ` · ${user.phone}` : ''}
            </p>
          </div>
          <RsvpFields form={form} onChange={handleChange} submitting={submitting} t={t} />
        </form>
      )}
    </GlassCard>
  );
}

function HostResponse({ rsvp }) {
  const { t } = useTranslation();
  if (!rsvp.hostResponse) {
    return (
      <p className="inline-flex min-h-[44px] items-center gap-2 rounded-card border border-gold/40 bg-gold/10 px-4 py-3 text-body text-gold">
        <Clock size={18} /> {t('rsvp.hostPending')}
      </p>
    );
  }
  const style = RESPONSE_STYLES[rsvp.hostResponse] || RESPONSE_STYLES.accepted;
  const Icon = style.icon;
  return (
    <p className={`inline-flex min-h-[44px] items-center gap-2 rounded-card border px-4 py-3 text-body ${style.tone}`}>
      <Icon size={18} /> {t(`rsvp.host_${rsvp.hostResponse}`)}
    </p>
  );
}

function RsvpFields({ form, onChange, submitting, t }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="rsvp-response" className="label">
            {t('rsvp.attendance')}
          </label>
          <select
            id="rsvp-response"
            name="response"
            className="input"
            value={form.response}
            onChange={onChange}
          >
            <option value="yes">{t('rsvp.yesFull')}</option>
            <option value="maybe">{t('rsvp.maybe')}</option>
            <option value="no">{t('rsvp.noFull')}</option>
          </select>
        </div>
        <div>
          <label htmlFor="rsvp-guests" className="label">
            {t('rsvp.guests')}
          </label>
          <input
            id="rsvp-guests"
            name="guestsCount"
            type="number"
            min="1"
            max="50"
            className="input"
            value={form.guestsCount}
            onChange={onChange}
          />
        </div>
      </div>

      <div>
        <label htmlFor="rsvp-message" className="label">
          {t('rsvp.messageOptional')}
        </label>
        <textarea
          id="rsvp-message"
          name="message"
          className="input min-h-[96px]"
          value={form.message}
          onChange={onChange}
        />
      </div>

      <button
        type="submit"
        className="btn-primary w-full"
        disabled={submitting}
      >
        {submitting && <Loader2 className="animate-spin" size={18} />}
        {submitting ? t('rsvp.sending') : t('rsvp.submit')}
      </button>
    </>
  );
}

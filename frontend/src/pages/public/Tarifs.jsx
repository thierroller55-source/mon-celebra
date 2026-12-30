import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import fr from '../../i18n/messages/fr.json';
import en from '../../i18n/messages/en.json';
import wo from '../../i18n/messages/wo.json';
import { PLAN_CATALOG, PUBLIC_PLAN_IDS } from '../../lib/plans.js';
import { getEntitlements } from '../../lib/plans.js';
import PlanCard from '../../components/plans/PlanCard.jsx';
import PaymentMethods from '../../components/plans/PaymentMethods.jsx';
import PaymentChoiceModal from '../../components/plans/PaymentChoiceModal.jsx';
import GlassCard from '../../components/design-system/GlassCard.jsx';
import { upgradeService } from '../../services/upgrade.service.js';
import { getPaymentMethods } from '../../lib/paymentMethods.js';
import { useAuth } from '../../hooks/useAuth.js';

export default function Tarifs() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [paymentInfo, setPaymentInfo] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const paymentMethods = getPaymentMethods(paymentInfo);
  const currentPlanId = getEntitlements(user).plan;

  useEffect(() => {
    let active = true;
    upgradeService
      .paymentInfo()
      .then((info) => {
        if (active) setPaymentInfo(info || {});
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const plans = useMemo(() => PUBLIC_PLAN_IDS.map((id) => PLAN_CATALOG[id]).filter(Boolean), []);
  const faq = t('pricing.faq.items', { returnObjects: true });
  const comparisonRows = t('pricing.comparison.rows', { returnObjects: true });
  const planNames = t('pricing.planNames', { returnObjects: true });

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10">
      <header className="mb-10 text-center">
        <p className="mx-auto mb-4 inline-flex min-h-[44px] items-center rounded-pill border border-gold/40 bg-glass px-4 py-2 font-ui text-label font-semibold uppercase tracking-label text-gold backdrop-blur-card">
          {t('pricing.badge')}
        </p>
        <h1 className="text-4xl font-bold sm:text-5xl">{t('pricing.title')}</h1>
        <p className="mt-3 text-lg text-muted">{t('pricing.subtitle')}</p>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((plan) => {
          const isCurrent = plan.id === currentPlanId;
          const highlighted = isCurrent || (!user && plan.id === 'event_pass');
          const price = plan.priceFcfa === null ? null : plan.priceFcfa;
          const planName = planNames[plan.id] || plan.id;
          let ctaLabel = t('pricing.cta.startFree');
          let ctaHref = null;
          let onCta = () => navigate('/dashboard/creer');

          if (plan.id === 'event_pass' || plan.id === 'pro') {
            ctaLabel = isCurrent ? t('pricing.cta.manage') : t('pricing.cta.pay');
            ctaHref = null;
            onCta = () => (isCurrent ? navigate('/dashboard/compte') : setSelectedPlan({ id: plan.id, name: planName, priceFcfa: price }));
          } else if (isCurrent) {
            ctaLabel = t('pricing.cta.current');
            onCta = () => navigate('/dashboard');
          }

          const features = [
            plan.id === 'free'
              ? t('pricing.features.freeEvents')
              : plan.id === 'event_pass'
                ? t('pricing.features.passEvents')
                : t('pricing.features.proEvents'),
            t('pricing.features.photos', { count: plan.limits.maxPhotosPerEvent }),
            t('pricing.features.albumPhotos', { count: plan.limits.maxAlbumPhotos }),
            plan.features.advancedRsvp
              ? t('pricing.features.rsvpAdvanced')
              : t('pricing.features.rsvpSimple'),
            plan.limits.maxGuestbookMessages === null
              ? t('pricing.features.guestbookUnlimited')
              : t('pricing.features.guestbookCount', { count: plan.limits.maxGuestbookMessages }),
            plan.features.removeBranding
              ? t('pricing.features.noBranding')
              : t('pricing.features.branding'),
            plan.features.customQr
              ? t('pricing.features.customQr')
              : t('pricing.features.shareLink'),
          ];

          return (
            <PlanCard
              key={plan.id}
              title={planName}
              subtitle={t(`pricing.planSubtitles.${plan.id}`)}
              priceFcfa={price}
              highlighted={highlighted}
              badge={isCurrent ? t('pricing.currentPlan') : undefined}
              ctaLabel={ctaLabel}
              ctaHref={ctaHref}
              onCta={onCta}
              features={features}
            />
          );
        })}
      </div>

      <section className="mt-10" id="faq">
        <h2 className="mb-4 text-2xl font-bold">{t('pricing.comparison.title')}</h2>
        <GlassCard className="hidden overflow-x-auto p-2 md:block">
          <table className="w-full min-w-[640px] text-label">
            <thead>
              <tr className="border-b border-line">
                <th className="px-4 py-3 text-left font-ui text-label font-semibold uppercase tracking-label text-muted">
                  {t('pricing.comparison.feature')}
                </th>
                {PUBLIC_PLAN_IDS.map((id) => (
                  <th
                    key={id}
                    className={`px-4 py-3 text-left font-ui text-label font-semibold uppercase tracking-label ${
                      id === currentPlanId ? 'text-gold' : 'text-muted'
                    }`}
                  >
                    {planNames[id]}
                    {id === currentPlanId && (
                      <span className="ml-2 rounded-pill border border-gold/40 bg-gold/10 px-2 py-0.5 text-[10px] normal-case tracking-normal">
                        {t('pricing.currentPlan')}
                      </span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {comparisonRows.map((row, i) => (
                <tr key={i} className="border-b border-line/60 last:border-0">
                  {row.map((cell, j) => (
                    <td key={j} className="px-4 py-3 align-top">{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </GlassCard>
        <div className="space-y-3 md:hidden">
          {PUBLIC_PLAN_IDS.map((id, col) => (
            <GlassCard key={id} className={id === currentPlanId ? 'border-gold/60 p-4' : 'p-4'}>
              <h3 className="mb-2 flex flex-wrap items-center gap-2 text-xl font-bold">
                {planNames[id]}
                {id === currentPlanId && (
                  <span className="rounded-pill border border-gold/40 bg-gold/10 px-2 py-0.5 text-xs font-semibold text-gold">
                    {t('pricing.currentPlan')}
                  </span>
                )}
              </h3>
              <dl className="space-y-1">
                {comparisonRows.map((row, i) => (
                  <div key={i} className="flex flex-col gap-1 border-b border-line/60 py-2 last:border-0">
                    <dt className="min-w-0 break-words font-ui text-label uppercase tracking-label text-muted">{row[0]}</dt>
                    <dd className="min-w-0 break-words font-medium">{row[col + 1]}</dd>
                  </div>
                ))}
              </dl>
            </GlassCard>
          ))}
        </div>
      </section>

      <GlassCard className="mt-8 p-5">
        <p className="font-ui text-label font-semibold uppercase tracking-label text-gold">
          {t('pricing.payment.title')}
        </p>
        <p className="mt-2 text-muted">{t('pricing.payment.text')}</p>
        <PaymentMethods methods={paymentMethods} />
      </GlassCard>

      <p className="mt-6 text-center text-sm text-muted">{t('pricing.albumNote')}</p>

      <PaymentChoiceModal
        open={Boolean(selectedPlan)}
        onClose={() => setSelectedPlan(null)}
        methods={paymentMethods}
        planName={selectedPlan?.name}
        priceFcfa={selectedPlan?.priceFcfa}
      />

      <section className="mt-8">
        <h2 className="mb-4 text-2xl font-bold">{t('pricing.faq.title')}</h2>
        <div className="space-y-3">
          {faq.map((item, i) => (
            <details key={i} className="glass-card p-4">
              <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold">{item.q}</summary>
              <p className="mt-2 text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <GlassCard className="mt-10 p-8 text-center">
        <h2 className="text-3xl font-bold">{t('pricing.ready.title')}</h2>
        <p className="mt-2 text-muted">{t('pricing.ready.text')}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link to="/dashboard/creer" className="btn-primary">{t('pricing.ready.create')}</Link>
          <a href="#faq" className="btn-outline">{t('pricing.ready.contact')}</a>
        </div>
      </GlassCard>
    </div>
  );
}

export function getTarifsMetadata(locale = 'fr') {
  const messages = { fr, en, wo }[locale] || fr;
  const title = `${messages.pricing.title} | ${messages.common.appName}`;
  const description = `${messages.pricing.subtitle} ${messages.pricing.payment.text}`;
  const base = 'https://mon-celebra.vercel.app';
  return {
    title,
    description,
    openGraph: {
      title,
      description: `${messages.pricing.subtitle} ${messages.pricing.payment.text}`,
      url: `${base}/${locale}/tarifs`,
      type: 'website',
    },
  };
}

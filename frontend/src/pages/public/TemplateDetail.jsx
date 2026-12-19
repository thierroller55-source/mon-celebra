import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Crown, Loader2, Sparkles } from 'lucide-react';
import { templateService } from '../../services/template.service.js';
import { categoryService } from '../../services/category.service.js';
import { getErrorMessage } from '../../services/api.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useLocalePath } from '../../context/LocaleContext.jsx';
import { resolveVariant } from '../../templates/registry.js';
import EventTemplate from '../../templates/EventTemplate.jsx';
import { buildTemplateSample } from '../../lib/templateSample.js';
import GlassCard from '../../components/design-system/GlassCard.jsx';

export default function TemplateDetail() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { user } = useAuth();
  const lp = useLocalePath();

  const [template, setTemplate] = useState(null);
  const [category, setCategory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([
      templateService.getById(id),
      categoryService.list().catch(() => []),
    ])
      .then(([tpl, categories]) => {
        if (!active) return;
        setTemplate(tpl);
        setCategory(categories.find((item) => item.slug === tpl.categorySlug) || null);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-2 text-muted">
        <Loader2 className="animate-spin" size={22} aria-hidden="true" />
        {t('templateDetail.loading')}
      </div>
    );
  }

  if (error || !template) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-16 text-center">
        <GlassCard className="space-y-4 p-6">
          <p className="font-heading text-4xl font-bold text-gold">{t('templateDetail.oops')}</p>
          <p className="text-muted">
            {error || t('templateDetail.notFound')}
          </p>
          <Link to={lp('/')} className="btn-primary w-full">
            <ArrowLeft size={16} aria-hidden="true" /> {t('common.backHome')}
          </Link>
        </GlassCard>
      </div>
    );
  }

  const sample = buildTemplateSample(template, category);
  const variant = resolveVariant(template.componentKey);
  const isPro =
    user?.plan === 'pro' &&
    (!user.proUntil || new Date(user.proUntil).getTime() > Date.now());
  const canUse = !template.isPremium || isPro || user?.role === 'admin';

  const createPath = `/dashboard/creer/${template.categorySlug}?template=${template._id}`;
  const createLink = lp(createPath);
  const redirect = encodeURIComponent(createPath);
  const loginLink = lp(`/connexion?redirect=${redirect}&reason=account-required`);
  const signupLink = lp(`/inscription?redirect=${redirect}&reason=account-required`);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <Link
        to={lp('/')}
        className="inline-flex min-h-[44px] items-center gap-1.5 font-ui text-label font-semibold uppercase tracking-label text-muted hover:text-gold"
      >
        <ArrowLeft size={16} aria-hidden="true" /> {t('templateDetail.backTemplates')}
      </Link>

      <header className="mb-6 mt-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-ui text-label font-semibold uppercase tracking-label text-gold">
            {category?.name || template.categorySlug}
          </p>
          <h1 className="mt-2 text-3xl font-bold sm:text-5xl">{template.name}</h1>
          <p className="mt-3 max-w-2xl text-muted">{t('templateDetail.description')}</p>
        </div>
        <span
          className={`inline-flex min-h-[44px] items-center gap-1 rounded-pill border px-4 font-ui text-label font-semibold uppercase tracking-label ${
            template.isPremium
              ? 'border-gold/50 bg-surface text-gold'
              : 'border-line bg-glass text-muted'
          }`}
        >
          {template.isPremium && <Crown size={14} aria-hidden="true" />}
          {template.isPremium ? t('templateDetail.premium') : t('templateDetail.free')}
        </span>
      </header>

      <GlassCard className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xl font-bold text-ink">
            {canUse
              ? t('templateDetail.canUseTitle')
              : t('templateDetail.cannotUseTitle')}
          </p>
          <p className="mt-1 text-muted">
            {canUse
              ? t('templateDetail.canUseText')
              : t('templateDetail.cannotUseText')}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canUse ? (
            user ? (
              <Link to={createLink} className="btn-primary">
                <Sparkles size={16} aria-hidden="true" /> {t('templateDetail.useTemplate')}
              </Link>
            ) : (
              <>
                <Link to={signupLink} className="btn-primary">
                  {t('templateDetail.createAccount')}
                </Link>
                <Link to={loginLink} className="btn-outline">
                  {t('common.login')}
                </Link>
              </>
            )
          ) : (
            <>
              <Link to={lp('/tarifs')} className="btn-primary">
                <Crown size={16} aria-hidden="true" /> {t('templateDetail.seeProPlans')}
              </Link>
              {!user && (
                <Link to={loginLink} className="btn-outline">
                  {t('common.login')}
                </Link>
              )}
            </>
          )}
        </div>
      </GlassCard>

      <div className="mt-6 overflow-hidden rounded-card border border-line bg-surface shadow-glass">
        <div className="flex items-center justify-between border-b border-line bg-glass px-4 py-3 font-ui text-label text-muted">
          <span>{t('templateDetail.previewTitle')}</span>
          <span className="rounded-pill border border-line bg-surface px-3 py-1">{t('templateDetail.sample')}</span>
        </div>
        <EventTemplate
          event={sample}
          category={category}
          variant={variant}
          preview
        />
      </div>
    </div>
  );
}

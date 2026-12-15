import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Crown, Loader2, Sparkles } from 'lucide-react';
import { templateService } from '../../services/template.service.js';
import { categoryService } from '../../services/category.service.js';
import { getErrorMessage } from '../../services/api.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useLocalePath } from '../../context/LocaleContext.jsx';
import { resolveVariant } from '../../templates/registry.js';
import EventTemplate from '../../templates/EventTemplate.jsx';
import { buildTemplateSample } from '../../lib/templateSample.js';

export default function TemplateDetail() {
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
      <div className="flex min-h-[50vh] items-center justify-center gap-2 text-celebra-dark/70">
        <Loader2 className="animate-spin" size={22} />
        Chargement du modele...
      </div>
    );
  }

  if (error || !template) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-16 text-center">
        <div className="card space-y-4 p-6">
          <p className="font-heading text-3xl font-bold text-celebra-gold">Oups</p>
          <p className="text-sm text-celebra-dark/75">
            {error || 'Ce modele est introuvable ou n’est plus disponible.'}
          </p>
          <Link to={lp('/')} className="btn-primary w-full">
            <ArrowLeft size={16} /> Retour a l&apos;accueil
          </Link>
        </div>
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
        className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-celebra-dark/70 hover:text-celebra-gold"
      >
        <ArrowLeft size={16} /> Retour aux modeles
      </Link>

      <header className="mb-6 mt-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-celebra-gold">
            {category?.name || template.categorySlug}
          </p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{template.name}</h1>
          <p className="mt-2 max-w-2xl text-sm text-celebra-dark/70">
            Apercu en direct de ce modele. Creez votre evenement pour remplacer
            les informations d&apos;exemple par les votres.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${
            template.isPremium
              ? 'bg-celebra-night text-celebra-gold'
              : 'bg-celebra-dark/5 text-celebra-dark/70'
          }`}
        >
          {template.isPremium && <Crown size={12} />}
          {template.isPremium ? 'Premium' : 'Gratuit'}
        </span>
      </header>

      <div className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold text-celebra-dark">
            {canUse
              ? 'Utilisez ce modele pour votre evenement'
              : 'Ce modele est reserve aux formules Pro'}
          </p>
          <p className="mt-1 text-sm text-celebra-dark/70">
            {canUse
              ? 'A l’etape suivante, vous personnaliserez le titre, la date, le lieu, le programme et les details.'
              : 'Passez a une formule Pro pour utiliser ce modele et tous les styles Premium.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canUse ? (
            user ? (
              <Link to={createLink} className="btn-primary">
                <Sparkles size={16} /> Utiliser ce modele
              </Link>
            ) : (
              <>
                <Link to={signupLink} className="btn-primary">
                  Creer mon compte
                </Link>
                <Link to={loginLink} className="btn-outline">
                  Se connecter
                </Link>
              </>
            )
          ) : (
            <>
              <Link to={lp('/tarifs')} className="btn-primary">
                <Crown size={16} /> Voir les formules Pro
              </Link>
              {!user && (
                <Link to={loginLink} className="btn-outline">
                  Se connecter
                </Link>
              )}
            </>
          )}
        </div>
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border border-celebra-dark/15 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-celebra-dark/10 bg-celebra-paper px-4 py-2 text-xs text-celebra-dark/60">
          <span>Apercu du modele</span>
          <span className="rounded-full bg-celebra-dark/5 px-2 py-0.5">Exemple</span>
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

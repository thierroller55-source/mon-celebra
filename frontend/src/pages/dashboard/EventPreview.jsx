import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Eye, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { eventService } from '../../services/event.service.js';
import { categoryService } from '../../services/category.service.js';
import { templateService } from '../../services/template.service.js';
import { getErrorMessage } from '../../services/api.js';
import { resolveVariant } from '../../templates/registry.js';
import EventTemplate from '../../templates/EventTemplate.jsx';
import PosterDownload from '../../components/event/PosterDownload.jsx';

export default function EventPreview() {
  const { id } = useParams();
  const { t } = useTranslation();

  const [event, setEvent] = useState(null);
  const [category, setCategory] = useState(null);
  const [variant, setVariant] = useState('classic');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([eventService.get(id), categoryService.list()])
      .then(async ([ev, categories]) => {
        if (!active) return;
        setEvent(ev);
        setCategory(categories.find((c) => c.slug === ev.category) || null);

        if (ev.templateId) {
          try {
            const templates = await templateService.list(ev.category);
            const template = templates.find((t) => t._id === ev.templateId);
            if (active && template) setVariant(resolveVariant(template.componentKey));
          } catch {
            /* modele par defaut */
          }
        }
      })
      .catch((err) => active && setError(getErrorMessage(err)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-muted">
        <Loader2 className="animate-spin" size={20} />
        Chargement de l&apos;apercu...
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <p role="alert" className="rounded-card border border-danger/30 bg-danger/10 px-4 py-3 text-base text-danger">
          {error || 'Evenement introuvable.'}
        </p>
        <Link to="/dashboard" className="btn-outline mt-4">
          <ArrowLeft size={16} /> Retour
        </Link>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface/85 shadow-card backdrop-blur-glass">
      <div className="flex items-center justify-between gap-3 border-b border-line bg-surface-solid/60 px-4 py-3">
        <span className="inline-flex items-center gap-2 text-sm font-medium text-muted">
          <Eye size={16} /> Apercu
        </span>
        <Link to={`/dashboard/evenements/${id}`} className="btn-outline">
          <ArrowLeft size={15} /> Quitter l&apos;apercu
        </Link>
      </div>

      {event.mainImage?.url && (
        <div className="border-b border-line px-4 py-4">
          <h2 className="mb-3 text-sm font-semibold text-muted">
            {event?.entitlements?.features?.customQr ? t('poster.sectionTitleQr') : t('poster.sectionTitle')}
          </h2>
          <div className="max-w-md">
            <PosterDownload event={event} showPosition />
          </div>
        </div>
      )}

      <EventTemplate event={event} category={category} variant={variant} />
    </div>
  );
}

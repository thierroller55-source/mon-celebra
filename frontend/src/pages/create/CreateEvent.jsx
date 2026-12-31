import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { categoryService } from '../../services/category.service.js';
import { eventService } from '../../services/event.service.js';
import { getErrorMessage, getFieldErrors } from '../../services/api.js';
import EventForm from '../../components/event/EventForm.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export default function CreateEvent({ categorySlug: categorySlugProp }) {
  const { t } = useTranslation();
  const toast = useToast();
  const params = useParams();
  const [searchParams] = useSearchParams();
  const categorySlug = categorySlugProp || params.categorySlug;
  const initialTemplateId = searchParams.get('template') || '';
  const navigate = useNavigate();
  const [category, setCategory] = useState(null);
  const [loadingCategory, setLoadingCategory] = useState(true);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingCategory(true);
    categoryService
      .list()
      .then((list) => {
        if (!active) return;
        const found = list.find((c) => c.slug === categorySlug) || null;
        setCategory(found);
        if (!found) setError('Categorie introuvable. Choisissez une categorie disponible.');
      })
      .catch((err) => active && setError(getErrorMessage(err)))
      .finally(() => active && setLoadingCategory(false));
    return () => {
      active = false;
    };
  }, [categorySlug]);

  const handleSubmit = async (
    payload,
    { files, publishNow, posterFile, posterQr, rightsConfirmed, music },
  ) => {
    setError('');
    setFieldErrors({});
    setNeedsVerification(false);
    if (!payload.title) {
      setError('Le titre est obligatoire.');
      return;
    }
    if (!posterFile) {
      setError("L'affiche de l'evenement est obligatoire.");
      return;
    }
    if (!rightsConfirmed) {
      setError("Vous devez confirmer avoir le droit d'utiliser ce visuel.");
      return;
    }
    if (payload.visibility === 'password' && !payload.accessCode) {
      setError("Un code d'acces est requis pour un evenement protege.");
      return;
    }

    setSubmitting(true);
    try {
      let event = await eventService.create(payload);
      const posterResult = await eventService.uploadEventPoster(event._id, posterFile, {
        rightsConfirmed,
        qr: posterQr,
      });
      event = posterResult.event;
      if (posterResult.posterQrReadable === false) {
        toast.info(t('poster.readabilityWarning'));
      }
      if (music?.file) {
        event = await eventService.uploadMusic(event._id, {
          file: music.file,
          filename: music.filename,
          mimeType: music.mimeType,
          duration: music.duration,
        });
      } else if (music?.url) {
        event = await eventService.uploadMusic(event._id, {
          url: music.url,
          filename: music.filename,
          duration: music.duration,
          mimeType: music.mimeType,
        });
      }
      if (publishNow) {
        event = await eventService.publish(event._id);
      }
      if (files.length) {
        await eventService.addPhotos(event._id, files);
      }
      navigate(publishNow ? `/e/${event.slug}` : '/dashboard');
    } catch (err) {
      const code = err?.response?.data?.code;
      setNeedsVerification(code === 'EMAIL_NOT_VERIFIED');
      setFieldErrors(getFieldErrors(err));
      setError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  if (loadingCategory) {
    return (
      <div className="flex justify-center py-16 text-muted">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  if (!category) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <p role="alert" className="mb-4 rounded-card border border-danger/30 bg-danger/10 px-4 py-3 text-base text-danger">
          {error || 'Categorie introuvable.'}
        </p>
        <Link to="/dashboard/creer" className="btn-primary">
          Choisir une categorie
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <h1 className="mb-2 font-display text-4xl font-bold text-ink">Creer un evenement</h1>
      <p className="mb-6 text-base text-muted">
        Categorie :{' '}
        <span className="font-medium text-ink">
          {category.emoji ? `${category.emoji} ` : ''}
          {category.name}
        </span>{' '}
        <Link to="/dashboard/creer" className="inline-flex min-h-[44px] items-center font-semibold text-gold hover:text-gold-light">
          (changer)
        </Link>
      </p>

      {needsVerification && (
        <div
          role="alert"
          className="mb-4 rounded-card border border-gold/25 bg-gold/10 px-4 py-3 text-base text-ink"
        >
          <p>{error}</p>
          <Link
            to="/dashboard/compte"
            className="mt-2 inline-block font-semibold text-gold hover:text-gold-light"
          >
            Aller a Mon compte pour renvoyer l&apos;email de confirmation
          </Link>
        </div>
      )}

      <EventForm
        category={category}
        mode="create"
        initialTemplateId={initialTemplateId}
        submitting={submitting}
        error={needsVerification ? '' : error}
        fieldErrors={fieldErrors}
        onSubmit={handleSubmit}
        onCancel={() => navigate('/dashboard')}
      />
    </div>
  );
}

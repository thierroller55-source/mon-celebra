import { useEffect, useMemo, useState } from 'react';
import {
  Loader2,
  ImagePlus,
  X,
  LocateFixed,
  Link2,
  Loader,
  Music,
  FolderOpen,
  Upload,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import PremiumTemplateDialog from '../plans/PremiumTemplateDialog.jsx';
import CategoryForm from '../form/CategoryForm.jsx';
import MapPicker from '../map/MapPicker.jsx';
import { AUDIO_ACCEPT, MAX_AUDIO_SIZE_MB, PLACE_TYPES } from '../../utils/constants.js';
import { normalizeAudioFile, readAudioDuration } from '../../lib/audioFile.js';
import { geoService } from '../../services/geo.service.js';
import { templateService } from '../../services/template.service.js';
import { getErrorMessage } from '../../services/api.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useLocalePath } from '../../context/LocaleContext.jsx';
import { parseGoogleMapsUrl, isShortMapsLink, isValidLatLng } from '../../lib/geo.js';
import { LOCALES, LANGUAGE_NAMES } from '../../i18n/config.js';
import { translatorFor } from '../../i18n/index.js';
import PosterQrEditor from './PosterQrEditor.jsx';

function toDateInput(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  const total = Math.round(seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

const BLOCKED_AUDIO_HOSTS = [
  'spotify.com',
  'deezer.com',
  'soundcloud.com',
  'music.apple.com',
];

function extractYouTubeId(value) {
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\./i, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0];
      return /^[A-Za-z0-9_-]{6,}$/.test(id || '') ? id : null;
    }
    if (
      host === 'youtube.com' ||
      host.endsWith('.youtube.com') ||
      host === 'youtube-nocookie.com'
    ) {
      if (url.pathname === '/watch') {
        const id = url.searchParams.get('v');
        return /^[A-Za-z0-9_-]{6,}$/.test(id || '') ? id : null;
      }
      const parts = url.pathname.split('/').filter(Boolean);
      if (
        (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') &&
        parts[1]
      ) {
        return /^[A-Za-z0-9_-]{6,}$/.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function isYouTubeMusicUrl(value) {
  return Boolean(extractYouTubeId(value));
}

function toYouTubeEmbedUrl(value) {
  const id = extractYouTubeId(value);
  return id ? `https://www.youtube-nocookie.com/embed/${id}` : '';
}

function readEventMusic(event) {
  const music = event?.settings?.music;
  if (music?.url) return music;
  if (event?.settings?.musicUrl) return { url: event.settings.musicUrl };
  return null;
}

function normalizeMusicPreview(url = '') {
  return isYouTubeMusicUrl(url) ? toYouTubeEmbedUrl(url) : url;
}

function buildInitial(categorySlug, event = null, initialTemplateId = '') {
  const location = event?.location || {};
  const design = event?.design || {};
  const templateId = event
    ? event?.templateId?._id || event?.templateId || ''
    : initialTemplateId;
  return {
    category: categorySlug,
    title: event?.title || '',
    tagline: event?.tagline || '',
    description: event?.description || '',
    date: toDateInput(event?.date),
    startTime: event?.startTime || '',
    endTime: event?.endTime || '',
    language: event?.language || 'fr',
    locationLabel: location.label || '',
    locationType: location.type || 'salle_reception',
    locationName: location.name || '',
    locationAddress: location.address || '',
    latitude: location.latitude != null ? String(location.latitude) : '',
    longitude: location.longitude != null ? String(location.longitude) : '',
    templateId,
    primaryColor: design.primaryColor || '#B08D57',
    secondaryColor: design.secondaryColor || '#1F2937',
    visibility: event?.visibility || 'public',
    accessCode: '',
    publishNow: false,
  };
}

function Field({ htmlFor, label, hint, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="label">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
    </div>
  );
}

/**
 * Formulaire evenement unifie (creation + edition).
 */
export default function EventForm({
  category,
  event = null,
  mode = 'create',
  initialTemplateId = '',
  submitting = false,
  error = '',
  fieldErrors = {},
  onSubmit,
  onCancel,
  submitLabel,
}) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const lp = useLocalePath();
  const categorySlug = category?.slug;
  const eventPremiumActive =
    event?.plan === 'event_pass' &&
    (!event.premiumUntil || new Date(event.premiumUntil).getTime() > Date.now());
  const isPro =
    (user?.plan === 'pro' &&
      (!user.proUntil || new Date(user.proUntil).getTime() > Date.now())) ||
    eventPremiumActive ||
    event?.plan === 'legacy' ||
    Boolean(event?.legacy);
  const [form, setForm] = useState(() =>
    buildInitial(categorySlug, event, initialTemplateId),
  );
  const [details, setDetails] = useState(() => event?.details || {});
  const [files, setFiles] = useState([]);
  const [posterFile, setPosterFile] = useState(null);
  const [posterPreview, setPosterPreview] = useState(
    () => event?.poster?.sourceUrl || event?.mainImage?.url || '',
  );
  const [posterQr, setPosterQr] = useState(() => event?.poster?.qr || null);
  const [posterCaption, setPosterCaption] = useState(() => t('poster.caption'));
  const [rightsConfirmed, setRightsConfirmed] = useState(
    () => Boolean(event?.poster?.sourceUrl),
  );
  const [posterError, setPosterError] = useState('');
  const [removePoster, setRemovePoster] = useState(false);
  const [geoBusy, setGeoBusy] = useState(false);
  const [linkValue, setLinkValue] = useState('');
  const [linkBusy, setLinkBusy] = useState(false);
  const [locationNote, setLocationNote] = useState('');
  const [premiumTemplate, setPremiumTemplate] = useState(null);

  const [musicFile, setMusicFile] = useState(null);
  const [musicLink, setMusicLink] = useState('');
  const [musicSavedUrl, setMusicSavedUrl] = useState('');
  const [musicPreviewIsYouTube, setMusicPreviewIsYouTube] = useState(
    () => isYouTubeMusicUrl(readEventMusic(event)?.url || ''),
  );
  const [musicPreview, setMusicPreview] = useState(() => normalizeMusicPreview(readEventMusic(event)?.url || ''));
  const [musicMeta, setMusicMeta] = useState(() => {
    const music = readEventMusic(event);
    return music
      ? {
          filename: music.filename || '',
          duration: music.duration ?? null,
          mimeType: music.mimeType || '',
        }
      : null;
  });
  const [musicRemove, setMusicRemove] = useState(false);
  const [musicError, setMusicError] = useState('');

  useEffect(() => {
    setForm(buildInitial(categorySlug, event, initialTemplateId));
    setDetails(event?.details || {});
    setFiles([]);
    setPosterFile(null);
    setPosterPreview(event?.poster?.sourceUrl || event?.mainImage?.url || '');
    setPosterQr(event?.poster?.qr || null);
    setRightsConfirmed(Boolean(event?.poster?.sourceUrl));
    setPosterError('');
    setRemovePoster(false);
    setLinkValue('');
    setLocationNote('');

    const existingMusic = readEventMusic(event);
    setMusicFile(null);
    setMusicLink('');
    setMusicSavedUrl('');
    setMusicPreview(existingMusic?.url || '');
    setMusicMeta(
      existingMusic
        ? {
            filename: existingMusic.filename || '',
            duration: existingMusic.duration ?? null,
            mimeType: existingMusic.mimeType || '',
          }
        : null,
    );
    setMusicRemove(false);
    setMusicError('');
  }, [categorySlug, event, initialTemplateId]);

  useEffect(
    () => () => {
      if (posterFile && posterPreview) URL.revokeObjectURL(posterPreview);
    },
    [posterFile, posterPreview],
  );

  useEffect(
    () => () => {
      if (musicPreview?.startsWith('blob:')) URL.revokeObjectURL(musicPreview);
    },
    [musicPreview],
  );

  useEffect(() => {
    let active = true;
    translatorFor(form.language)
      .then((tr) => {
        if (active) setPosterCaption(tr('poster.caption'));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [form.language]);

  useEffect(() => {
    if (!categorySlug || !initialTemplateId || event) return undefined;
    let active = true;
    templateService
      .list(categorySlug)
      .then((list) => {
        if (!active) return;
        const selected = list.find((tpl) => tpl._id === initialTemplateId);
        if (!selected) return;
        if (selected.isPremium && !isPro) {
          setPremiumTemplate(selected);
          setForm((f) => ({ ...f, templateId: '' }));
          return;
        }
        setForm((f) => ({
          ...f,
          templateId: selected._id,
          ...(selected.layout?.primaryColor
            ? { primaryColor: selected.layout.primaryColor }
            : {}),
          ...(selected.layout?.secondaryColor
            ? { secondaryColor: selected.layout.secondaryColor }
            : {}),
        }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [categorySlug, initialTemplateId, event, isPro]);

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handlePickLocation = (latitude, longitude) => {
    setLocationNote('');
    setForm((f) => ({
      ...f,
      latitude: latitude.toFixed(6),
      longitude: longitude.toFixed(6),
    }));
  };

  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      setLocationNote(t('editor.geoUnavailable'));
      return;
    }
    setGeoBusy(true);
    setLocationNote('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({
          ...f,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }));
        setGeoBusy(false);
        setLocationNote(t('editor.geoSelected'));
      },
      (err) => {
        setGeoBusy(false);
        setLocationNote(
          err.code === err.PERMISSION_DENIED ? t('editor.geoDenied') : t('editor.geoError'),
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleMapsLink = async () => {
    const value = linkValue.trim();
    if (!value) return;
    setLocationNote('');
    const direct = parseGoogleMapsUrl(value);
    if (direct) {
      handlePickLocation(direct.lat, direct.lng);
      setLinkValue('');
      setLocationNote(t('editor.linkExtracted'));
      return;
    }
    if (!isShortMapsLink(value)) {
      setLocationNote(t('editor.linkUnknown'));
      return;
    }
    setLinkBusy(true);
    try {
      const coords = await geoService.resolveLink(value);
      handlePickLocation(coords.lat, coords.lng);
      setLinkValue('');
      setLocationNote(t('editor.linkExtracted'));
    } catch (err) {
      setLocationNote(getErrorMessage(err));
    } finally {
      setLinkBusy(false);
    }
  };

  const handleMusicSelect = (file) => {
    const normalized = normalizeAudioFile(file);
    if (!normalized.ok) {
      setMusicError(
        normalized.error === 'tooLarge'
          ? t('music.tooLarge', { max: MAX_AUDIO_SIZE_MB })
          : normalized.error === 'empty'
            ? t('music.emptyFile')
            : t('music.invalidType'),
      );
      return;
    }

    if (musicPreview?.startsWith('blob:')) URL.revokeObjectURL(musicPreview);
    const objectUrl = URL.createObjectURL(normalized.file);
    setMusicFile(normalized.file);
    setMusicSavedUrl('');
    setMusicPreviewIsYouTube(false);
    setMusicLink('');
    setMusicRemove(false);
    setMusicError('');
    setMusicPreview(objectUrl);
    setMusicMeta({
      filename: normalized.filename,
      duration: null,
      mimeType: normalized.mimeType,
    });

    readAudioDuration(normalized.file).then((duration) => {
      setMusicMeta((meta) =>
        meta?.filename === normalized.filename
          ? { ...meta, duration }
          : meta,
      );
    });
  };

  const handleMusicLink = () => {
    const value = musicLink.trim();
    if (!value) return;
    let parsed;
    try {
      parsed = new URL(value);
    } catch {
      setMusicError(t('music.invalidLink'));
      return;
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      setMusicError(t('music.invalidLink'));
      return;
    }
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    if (
      host === 'youtu.be' ||
      host === 'youtube.com' ||
      host.endsWith('.youtube.com') ||
      host === 'youtube-nocookie.com'
    ) {
      if (!isYouTubeMusicUrl(value)) {
        setMusicError(t('music.invalidLink'));
        return;
      }
    }
    const blocked = BLOCKED_AUDIO_HOSTS.some(
      (domain) => host === domain || host.endsWith(`.${domain}`),
    );
    if (blocked) {
      setMusicError(t('music.notDirect'));
      return;
    }
    if (musicPreview?.startsWith('blob:')) URL.revokeObjectURL(musicPreview);
    const youtube = isYouTubeMusicUrl(value);
    const previewUrl = youtube ? toYouTubeEmbedUrl(value) : value;
    setMusicFile(null);
    setMusicRemove(false);
    setMusicError('');
    setMusicSavedUrl(value);
    setMusicPreviewIsYouTube(youtube);
    setMusicPreview(previewUrl);
    setMusicMeta({
      filename: youtube
        ? `YouTube (${extractYouTubeId(value)})`
        : decodeURIComponent(parsed.pathname.split('/').pop() || ''),
      duration: null,
      mimeType: youtube ? 'video/youtube' : '',
    });
    setMusicLink('');
  };

  const handleMusicRemove = () => {
    if (musicPreview?.startsWith('blob:')) URL.revokeObjectURL(musicPreview);
    setMusicFile(null);
    setMusicLink('');
    setMusicSavedUrl('');
    setMusicPreviewIsYouTube(false);
    setMusicPreview('');
    setMusicMeta(null);
    setMusicRemove(true);
    setMusicError('');
  };

  const handlePosterSelect = (file) => {
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (file.type && !allowed.includes(file.type)) {
      setPosterError(t('editor.posterInvalidType'));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setPosterError(t('editor.posterTooLarge'));
      return;
    }
    setPosterError('');
    setPosterFile(file);
    setRemovePoster(false);
    setPosterPreview(URL.createObjectURL(file));
    setPosterQr((current) => ({
      ...(current || {}),
      x: null,
      y: null,
      size: current?.size || 0.2,
      position: current?.position || 'bottom-right',
      captionVisible: current?.captionVisible !== false,
    }));
  };

  const clearPoster = () => {
    setPosterFile(null);
    setPosterPreview('');
    setPosterQr(null);
    setRightsConfirmed(false);
    setPosterError('');
    setRemovePoster(true);
  };

  const cleanedDetails = useMemo(() => {
    const result = {};
    Object.entries(details).forEach(([key, value]) => {
      if (value === undefined || value === '') return;
      if (Array.isArray(value) && value.length === 0) return;
      result[key] = value;
    });
    return result;
  }, [details]);

  const buildPayload = () => {
    const payload = {
      category: form.category,
      title: form.title.trim(),
      visibility: form.visibility,
      language: form.language,
      design: {
        primaryColor: form.primaryColor,
        secondaryColor: form.secondaryColor,
        customTexts: { headline: form.title.trim() },
      },
      templateId: form.templateId || null,
      details: cleanedDetails,
    };
    if (form.tagline.trim()) payload.tagline = form.tagline.trim();
    if (form.description.trim()) payload.description = form.description.trim();
    if (form.date) payload.date = form.date;
    if (form.startTime) payload.startTime = form.startTime;
    if (form.endTime) payload.endTime = form.endTime;

    const location = { label: form.locationLabel, type: form.locationType };
    if (form.locationName.trim()) location.name = form.locationName.trim();
    if (form.locationAddress.trim()) location.address = form.locationAddress.trim();
    if (isValidLatLng(form.latitude, form.longitude)) {
      location.latitude = Number(form.latitude);
      location.longitude = Number(form.longitude);
    }
    payload.location = location;

    if (form.visibility === 'password' && form.accessCode) {
      payload.accessCode = form.accessCode;
    }
    return payload;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (posterFile && !rightsConfirmed) {
      setPosterError(t('editor.posterRightsRequired'));
      return;
    }
    onSubmit(buildPayload(), {
      files,
      publishNow: form.publishNow,
      posterFile,
      removePoster,
      posterQr,
      rightsConfirmed,
      music: {
        file: musicFile,
        url: musicSavedUrl,
        remove: musicRemove,
        duration: musicMeta?.duration ?? null,
        filename: musicMeta?.filename || '',
        mimeType: musicMeta?.mimeType || '',
      },
    });
  };

  if (!category) return null;

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {error && (
        <p role="alert" className="rounded-card border border-danger/30 bg-danger/10 px-4 py-3 text-base text-danger">
          {error}
        </p>
      )}

      <section className="rounded-card border border-line bg-surface/85 shadow-card backdrop-blur-glass space-y-4 p-4 sm:p-6">
        <h2 className="font-semibold">{t('editor.posterTitle')}</h2>
        <p className="text-sm text-muted">{t('editor.posterHint')}</p>

        <input
          id="poster"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => handlePosterSelect(e.target.files?.[0])}
        />

        {posterPreview ? (
          <div className="space-y-4">
            <div className="relative overflow-hidden rounded-xl border border-line">
              <img
                src={posterPreview}
                alt={t('editor.posterAlt')}
                className="max-h-96 w-full object-contain"
              />
              <div className="absolute right-2 top-2 flex gap-2">
                <label
                  htmlFor="poster"
                  className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg bg-surface/95 text-ink shadow hover:bg-surface-solid"
                  aria-label={t('editor.posterReplace')}
                >
                  <ImagePlus size={16} />
                </label>
                <button
                  type="button"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-surface/95 text-danger shadow hover:bg-surface-solid"
                  onClick={clearPoster}
                  aria-label={t('editor.posterRemove')}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold">{t('poster.editorTitle')}</h3>
              <p className="mb-3 text-xs text-muted">{t('poster.editorHint')}</p>
              <PosterQrEditor
                src={posterPreview}
                qr={posterQr}
                caption={posterCaption}
                onChange={setPosterQr}
                t={t}
              />
            </div>
          </div>
        ) : (
          <label
            htmlFor="poster"
            className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-line px-4 py-10 text-center text-sm text-muted hover:border-gold"
          >
            <ImagePlus size={24} />
            <span className="font-medium text-ink">{t('editor.posterImport')}</span>
            <span>{t('editor.posterFormats')}</span>
          </label>
        )}

        {posterFile && (
          <div className="space-y-1">
            <label className="inline-flex min-h-[44px] items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0 h-11 w-11 shrink-0 cursor-pointer accent-[var(--gold)]"
                checked={rightsConfirmed}
                onChange={(event) => {
                  setRightsConfirmed(event.target.checked);
                  if (event.target.checked) setPosterError('');
                }}
              />
              <span className="pt-2">{t('editor.posterRights')}</span>
            </label>
            <p className="pl-8 text-sm text-muted">{t('editor.posterRightsHint')}</p>
          </div>
        )}

        <p className="rounded-card border border-gold/25 bg-gold/10 px-3 py-2 text-sm text-muted">
          {t('editor.posterShareHint')}
        </p>

        {posterError && (
          <p role="alert" className="rounded-card border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {posterError}
          </p>
        )}
      </section>

      <section className="rounded-card border border-line bg-surface/85 shadow-card backdrop-blur-glass space-y-4 p-4 sm:p-6">
        <h2 className="font-semibold">{t('editor.eventSection')}</h2>

        <Field htmlFor="title" label={`${t('editor.title')} *`}>
          <input
            id="title"
            name="title"
            className="input"
            placeholder={t('editor.titlePlaceholder')}
            value={form.title}
            onChange={handleChange}
            required
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field htmlFor="date" label={t('editor.date')}>
            <input
              id="date"
              name="date"
              type="date"
              className="input"
              value={form.date}
              onChange={handleChange}
            />
          </Field>
          <Field htmlFor="tagline" label={t('editor.tagline')}>
            <input
              id="tagline"
              name="tagline"
              className="input"
              value={form.tagline}
              onChange={handleChange}
            />
          </Field>
        </div>

        <Field htmlFor="description" label={t('editor.description')}>
          <textarea
            id="description"
            name="description"
            className="input"
            value={form.description}
            onChange={handleChange}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field htmlFor="startTime" label={t('editor.startTime')}>
            <input
              id="startTime"
              name="startTime"
              type="time"
              className="input"
              value={form.startTime}
              onChange={handleChange}
            />
          </Field>
          <Field htmlFor="endTime" label={t('editor.endTime')}>
            <input
              id="endTime"
              name="endTime"
              type="time"
              className="input"
              value={form.endTime}
              onChange={handleChange}
            />
          </Field>
        </div>

        <Field
          htmlFor="language"
          label={t('editor.eventLanguage')}
          hint={t('editor.eventLanguageHint')}
        >
          <select
            id="language"
            name="language"
            className="input"
            value={form.language}
            onChange={handleChange}
          >
            {LOCALES.map((code) => (
              <option key={code} value={code} lang={code}>
                {LANGUAGE_NAMES[code]}
              </option>
            ))}
          </select>
        </Field>
      </section>

      <CategoryForm
        category={category}
        value={details}
        onChange={setDetails}
        errors={fieldErrors}
      />

      <section className="rounded-card border border-line bg-surface/85 shadow-card backdrop-blur-glass space-y-4 p-4 sm:p-6">
        <h2 className="font-semibold">{t('editor.placeSection')}</h2>

        <Field htmlFor="locationType" label={t('editor.locationType')}>
          <select
            id="locationType"
            name="locationType"
            className="input"
            value={form.locationType}
            onChange={handleChange}
          >
            {PLACE_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
        </Field>

        <div>
          <p className="label">{t('editor.mapPosition')}</p>
          <MapPicker
            latitude={form.latitude}
            longitude={form.longitude}
            onChange={handlePickLocation}
          />
          <p className="mt-1 text-sm text-muted">{t('editor.mapHint')}</p>
        </div>

        <div>
          <button
            type="button"
            className="btn-outline"
            onClick={handleGeolocate}
            disabled={geoBusy}
          >
            {geoBusy ? <Loader className="animate-spin" size={15} /> : <LocateFixed size={15} />}
            {t('editor.currentPosition')}
          </button>
        </div>

        <Field htmlFor="mapsLink" label={t('editor.pasteLink')}>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="mapsLink"
              className="input"
              value={linkValue}
              onChange={(e) => setLinkValue(e.target.value)}
              placeholder={t('editor.linkPlaceholder')}
            />
            <button
              type="button"
              className="btn-outline w-full sm:w-auto"
              onClick={handleMapsLink}
              disabled={linkBusy || !linkValue.trim()}
            >
              {linkBusy ? <Loader className="animate-spin" size={15} /> : <Link2 size={15} />}
              {t('editor.useLink')}
            </button>
          </div>
        </Field>

        {locationNote && <p className="text-sm text-muted">{locationNote}</p>}
      </section>

      <section className="rounded-card border border-line bg-surface/85 shadow-card backdrop-blur-glass space-y-4 p-4 sm:p-6">
        <h2 className="font-semibold">{t('editor.gallerySection')}</h2>

        {mode === 'create' ? (
          <div>
            <label htmlFor="photos" className="label">
              {t('editor.photos', { max: isPro ? 20 : 5 })}
            </label>
            <input
              id="photos"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="input"
              onChange={(e) => setFiles(Array.from(e.target.files || []))}
            />
            {files.length > 0 && (
              <p className="mt-1 text-sm text-muted">
                {t('editor.photosCount', { count: files.length })}
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted">{t('editor.galleryHint')}</p>
        )}
      </section>

      <section className="rounded-card border border-line bg-surface/85 shadow-card backdrop-blur-glass space-y-4 p-4 sm:p-6">
        <h2 className="font-semibold">🎵 {t('music.sectionTitle')}</h2>
        <p className="text-sm text-muted">{t('music.sectionHint')}</p>

        <div>
          <input
            id="musicFile"
            type="file"
            accept={AUDIO_ACCEPT}
            className="hidden"
            onChange={(e) => {
              handleMusicSelect(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="musicFile" className="btn-primary w-full cursor-pointer sm:w-auto">
              <Music size={15} />
              {t('music.choose')}
            </label>
            <label htmlFor="musicFile" className="btn-outline w-full cursor-pointer sm:w-auto">
              <FolderOpen size={15} />
              {t('music.importFromFiles')}
            </label>
          </div>
          <p className="mt-2 text-sm text-muted">{t('music.iosHint')}</p>
          <p className="mt-1 text-sm text-muted">{t('music.formats', { max: MAX_AUDIO_SIZE_MB })}</p>
        </div>

        <div>
          <label htmlFor="musicLink" className="label">
            {t('music.linkLabel')}
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="musicLink"
              className="input"
              value={musicLink}
              onChange={(e) => setMusicLink(e.target.value)}
              placeholder={t('music.linkPlaceholder')}
            />
            <button
              type="button"
              className="btn-outline w-full sm:w-auto"
              onClick={handleMusicLink}
              disabled={!musicLink.trim()}
            >
              <Link2 size={15} />
              {t('music.useLink')}
            </button>
          </div>
        </div>

        {musicError && (
          <p role="alert" className="rounded-card border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {musicError}
          </p>
        )}

        {musicPreview && !musicRemove ? (
          <div className="space-y-3 rounded-xl border border-line p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-2 truncate text-sm font-medium">
                <Music size={15} className="shrink-0 text-gold" />
                <span className="truncate">{musicMeta?.filename || t('music.selected')}</span>
              </p>
              {musicMeta?.duration ? (
                <span className="shrink-0 text-xs text-muted">
                  {formatDuration(musicMeta.duration)}
                </span>
              ) : null}
            </div>
            {musicPreviewIsYouTube ? (
              <div className="overflow-hidden rounded-xl border border-line bg-black">
                <iframe
                  title={musicMeta?.filename || 'Aperçu YouTube'}
                  src={musicPreview}
                  className="aspect-video w-full"
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <audio controls src={musicPreview} className="h-11 w-full max-w-full" preload="metadata" />
            )}
            <div className="flex flex-wrap gap-2">
              <label htmlFor="musicFile" className="btn-outline cursor-pointer">
                <Upload size={15} />
                {t('music.replace')}
              </label>
              <button
                type="button"
                className="btn-outline text-danger"
                onClick={handleMusicRemove}
              >
                <Trash2 size={15} />
                {t('music.remove')}
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted">{t('music.none')}</p>
        )}
      </section>

      <section className="rounded-card border border-line bg-surface/85 shadow-card backdrop-blur-glass space-y-4 p-4 sm:p-6">
        <h2 className="font-semibold">{t('editor.publicationSection')}</h2>

        <Field htmlFor="visibility" label={t('editor.visibility')}>
          <select
            id="visibility"
            name="visibility"
            className="input"
            value={form.visibility}
            onChange={handleChange}
          >
            <option value="public">{t('editor.visibilityPublic')}</option>
            <option value="private">{t('editor.visibilityPrivate')}</option>
            <option value="password">{t('editor.visibilityPassword')}</option>
          </select>
        </Field>

        {form.visibility === 'password' && (
          <Field htmlFor="accessCode" label={t('editor.accessCode')}>
            <input
              id="accessCode"
              name="accessCode"
              className="input"
              value={form.accessCode}
              onChange={handleChange}
            />
          </Field>
        )}

        {mode === 'create' && (
          <label className="inline-flex min-h-[44px] items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-11 w-11 shrink-0 cursor-pointer accent-[var(--gold)]"
              checked={form.publishNow}
              onChange={(e) => setForm((f) => ({ ...f, publishNow: e.target.checked }))}
            />
            {t('editor.publishNow')}
          </label>
        )}
      </section>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button type="button" className="btn-outline w-full sm:w-auto" onClick={onCancel} disabled={submitting}>
          {t('editor.cancel')}
        </button>
        <button type="submit" className="btn-primary w-full sm:w-auto" disabled={submitting}>
          {submitting && <Loader2 className="animate-spin" size={16} />}
          {submitting ? t('editor.submitting') : submitLabel || t('editor.submitCreate')}
        </button>
      </div>
      </form>
      <PremiumTemplateDialog
        open={Boolean(premiumTemplate)}
        template={premiumTemplate}
        onClose={() => setPremiumTemplate(null)}
        onDiscover={() => {
          setPremiumTemplate(null);
          navigate(lp('/tarifs'));
        }}
      />
    </>
  );
}

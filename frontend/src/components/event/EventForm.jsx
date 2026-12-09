import { useEffect, useMemo, useState } from 'react';
import {
  Loader2,
  ImagePlus,
  X,
  LocateFixed,
  Link2,
  Loader,
  Crown,
  Check,
  Music,
  Upload,
  Trash2,
  Lock,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import PremiumTemplateDialog from '../plans/PremiumTemplateDialog.jsx';
import CategoryForm from '../form/CategoryForm.jsx';
import MapPicker from '../map/MapPicker.jsx';
import { PLACE_TYPES, MAX_AUDIO_SIZE_MB } from '../../utils/constants.js';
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

const AUDIO_TYPES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
  'audio/ogg',
  'audio/webm',
];

const BLOCKED_AUDIO_HOSTS = [
  'youtube.com',
  'youtu.be',
  'spotify.com',
  'deezer.com',
  'soundcloud.com',
  'music.apple.com',
];

function readEventMusic(event) {
  const music = event?.settings?.music;
  if (music?.url) return music;
  if (event?.settings?.musicUrl) return { url: event.settings.musicUrl };
  return null;
}

function buildInitial(categorySlug, event = null) {
  const location = event?.location || {};
  const design = event?.design || {};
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
    templateId: event?.templateId?._id || event?.templateId || '',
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
      {hint && <p className="mt-1 text-xs text-celebra-dark/70">{hint}</p>}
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
  const [form, setForm] = useState(() => buildInitial(categorySlug, event));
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
  const [templates, setTemplates] = useState([]);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [templateFilter, setTemplateFilter] = useState('all');
  const [premiumTemplate, setPremiumTemplate] = useState(null);

  const [musicFile, setMusicFile] = useState(null);
  const [musicLink, setMusicLink] = useState('');
  const [musicSavedUrl, setMusicSavedUrl] = useState('');
  const [musicPreview, setMusicPreview] = useState(() => readEventMusic(event)?.url || '');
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
    setForm(buildInitial(categorySlug, event));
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
  }, [categorySlug, event]);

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
    if (!categorySlug) {
      setTemplates([]);
      return undefined;
    }
    let active = true;
    setTemplatesLoading(true);
    templateService
      .list(categorySlug)
      .then((list) => {
        if (active) setTemplates(list);
      })
      .catch(() => {
        if (active) setTemplates([]);
      })
      .finally(() => {
        if (active) setTemplatesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [categorySlug]);

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const selectTemplate = (tpl) => {
    setForm((f) => ({
      ...f,
      templateId: tpl?._id || '',
      ...(tpl?.layout?.primaryColor ? { primaryColor: tpl.layout.primaryColor } : {}),
      ...(tpl?.layout?.secondaryColor ? { secondaryColor: tpl.layout.secondaryColor } : {}),
    }));
  };

  const freeTemplateCount = templates.filter((tpl) => !tpl.isPremium).length;
  const premiumTemplateCount = templates.filter((tpl) => tpl.isPremium).length;
  const filteredTemplates = useMemo(() => {
    if (templateFilter === 'free') return templates.filter((tpl) => !tpl.isPremium);
    if (templateFilter === 'premium') return templates.filter((tpl) => tpl.isPremium);
    return templates;
  }, [templateFilter, templates]);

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
    if (!file) return;
    if (file.type && !AUDIO_TYPES.includes(file.type)) {
      setMusicError(t('music.invalidType'));
      return;
    }
    if (file.size > MAX_AUDIO_SIZE_MB * 1024 * 1024) {
      setMusicError(t('music.tooLarge', { max: MAX_AUDIO_SIZE_MB }));
      return;
    }
    if (musicPreview?.startsWith('blob:')) URL.revokeObjectURL(musicPreview);
    const objectUrl = URL.createObjectURL(file);
    setMusicFile(file);
    setMusicSavedUrl('');
    setMusicLink('');
    setMusicRemove(false);
    setMusicError('');
    setMusicPreview(objectUrl);
    setMusicMeta({ filename: file.name, duration: null, mimeType: file.type });

    const audio = new Audio();
    audio.preload = 'metadata';
    audio.src = objectUrl;
    audio.onloadedmetadata = () => {
      const value = audio.duration;
      setMusicMeta((meta) => ({
        ...(meta || {}),
        duration: Number.isFinite(value) && value > 0 ? value : null,
      }));
    };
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
    const blocked = BLOCKED_AUDIO_HOSTS.some(
      (domain) => host === domain || host.endsWith(`.${domain}`),
    );
    if (blocked) {
      setMusicError(t('music.notDirect'));
      return;
    }
    if (musicPreview?.startsWith('blob:')) URL.revokeObjectURL(musicPreview);
    setMusicFile(null);
    setMusicRemove(false);
    setMusicError('');
    setMusicSavedUrl(value);
    setMusicPreview(value);
    setMusicMeta({
      filename: decodeURIComponent(parsed.pathname.split('/').pop() || ''),
      duration: null,
      mimeType: '',
    });
    setMusicLink('');
  };

  const handleMusicRemove = () => {
    if (musicPreview?.startsWith('blob:')) URL.revokeObjectURL(musicPreview);
    setMusicFile(null);
    setMusicLink('');
    setMusicSavedUrl('');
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
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="card space-y-4 p-6">
        <h2 className="font-semibold">{t('editor.posterTitle')}</h2>
        <p className="text-sm text-celebra-dark/75">{t('editor.posterHint')}</p>

        <input
          id="poster"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => handlePosterSelect(e.target.files?.[0])}
        />

        {posterPreview ? (
          <div className="space-y-4">
            <div className="relative overflow-hidden rounded-xl border border-celebra-dark/20">
              <img
                src={posterPreview}
                alt={t('editor.posterAlt')}
                className="max-h-96 w-full object-contain"
              />
              <div className="absolute right-2 top-2 flex gap-2">
                <label
                  htmlFor="poster"
                  className="cursor-pointer rounded-lg bg-white/90 p-1.5 text-celebra-night shadow hover:bg-white"
                  aria-label={t('editor.posterReplace')}
                >
                  <ImagePlus size={16} />
                </label>
                <button
                  type="button"
                  className="rounded-lg bg-white/90 p-1.5 text-red-600 shadow hover:bg-white"
                  onClick={clearPoster}
                  aria-label={t('editor.posterRemove')}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold">{t('poster.editorTitle')}</h3>
              <p className="mb-3 text-xs text-celebra-dark/70">{t('poster.editorHint')}</p>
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
            className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-celebra-dark/20 px-4 py-10 text-center text-sm text-celebra-dark/75 hover:border-celebra-gold"
          >
            <ImagePlus size={24} />
            <span className="font-medium text-celebra-dark">{t('editor.posterImport')}</span>
            <span>{t('editor.posterFormats')}</span>
          </label>
        )}

        {posterFile && (
          <div className="space-y-1">
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={rightsConfirmed}
                onChange={(event) => {
                  setRightsConfirmed(event.target.checked);
                  if (event.target.checked) setPosterError('');
                }}
              />
              <span>{t('editor.posterRights')}</span>
            </label>
            <p className="pl-6 text-xs text-celebra-dark/70">{t('editor.posterRightsHint')}</p>
          </div>
        )}

        {posterError && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {posterError}
          </p>
        )}
      </section>

      <section className="card space-y-4 p-6">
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

      <section className="card space-y-4 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">{t('editor.templateSection')}</h2>
            <p className="mt-1 text-sm text-celebra-dark/75">{t('editor.templateHint')}</p>
          </div>
          <span className="rounded-full bg-celebra-dark/5 px-3 py-1 text-xs font-medium text-celebra-dark/70">
            {t('editor.templateCount', { count: templates.length })}
          </span>
        </div>

        {!isPro && (
          <div className="flex items-start gap-2 rounded-xl border border-celebra-gold/25 bg-celebra-gold/10 px-3 py-2 text-xs text-celebra-dark/75">
            <Crown size={15} className="mt-0.5 shrink-0 text-celebra-gold" />
            <span>{t('editor.templatePremiumHint')}</span>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: t('editor.templateFilterAll') },
            { id: 'free', label: `${t('editor.templateFilterFree')} (${freeTemplateCount})` },
            {
              id: 'premium',
              label: `${t('editor.templateFilterPremium')} (${premiumTemplateCount})`,
            },
          ].map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() => setTemplateFilter(filter.id)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                templateFilter === filter.id
                  ? 'border-celebra-gold bg-celebra-gold text-white'
                  : 'border-celebra-dark/20 text-celebra-dark/70 hover:border-celebra-gold/60 hover:text-celebra-dark'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {templatesLoading ? (
          <div className="flex items-center gap-2 text-sm text-celebra-dark/70">
            <Loader2 className="animate-spin" size={15} /> {t('editor.templateLoading')}
          </div>
        ) : (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => selectTemplate(null)}
              className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition ${
                !form.templateId
                  ? 'border-celebra-gold bg-celebra-gold/5'
                  : 'border-celebra-dark/20 hover:border-celebra-gold/60'
              }`}
            >
              <span className="flex items-center gap-2">
                <span className="h-8 w-8 rounded-lg bg-gradient-to-br from-celebra-gold to-celebra-night" />
                <span>{t('editor.templateDefault')}</span>
              </span>
              {!form.templateId && <Check size={16} className="text-celebra-gold" />}
            </button>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredTemplates.map((tpl) => {
                const locked = tpl.isPremium && !isPro;
                const selected = form.templateId === tpl._id;
                return (
                  <button
                    key={tpl._id}
                    type="button"
                    onClick={() =>
                      locked ? setPremiumTemplate(tpl) : selectTemplate(tpl)
                    }
                    title={locked ? t('editor.templateLocked') : undefined}
                    aria-pressed={selected}
                    aria-disabled={locked}
                    className={`group overflow-hidden rounded-xl border bg-white text-left transition ${
                      selected
                        ? 'border-celebra-gold ring-2 ring-celebra-gold/30'
                        : 'border-celebra-dark/15 hover:-translate-y-0.5 hover:border-celebra-gold/60 hover:shadow-lg'
                    }`}
                  >
                    <span className="relative block aspect-[3/4] overflow-hidden bg-celebra-dark/5">
                      {tpl.thumbnail ? (
                        <img
                          src={tpl.thumbnail}
                          alt={tpl.name}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <span
                          className="block h-full w-full"
                          style={{
                            background: `linear-gradient(135deg, ${
                              tpl.layout?.primaryColor || '#B08D57'
                            }, ${tpl.layout?.secondaryColor || '#1F2937'})`,
                          }}
                        />
                      )}
                      <span
                        className={`absolute left-2 top-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                          tpl.isPremium
                            ? 'bg-celebra-night/90 text-celebra-gold'
                            : 'bg-white/95 text-celebra-dark'
                        }`}
                      >
                        {tpl.isPremium ? <Crown size={10} /> : null}
                        {tpl.isPremium
                          ? t('editor.templatePremium')
                          : t('editor.templateFree')}
                      </span>
                      {locked && (
                        <span className="absolute right-2 top-2 rounded-full bg-celebra-night/85 p-1.5 text-white">
                          <Lock size={13} />
                        </span>
                      )}
                      {selected && (
                        <span className="absolute bottom-2 right-2 rounded-full bg-celebra-gold p-1.5 text-white shadow">
                          <Check size={14} />
                        </span>
                      )}
                    </span>
                    <span className="block space-y-0.5 p-3">
                      <span className="block text-sm font-semibold text-celebra-dark">
                        {tpl.name}
                      </span>
                      <span className="block text-[11px] uppercase tracking-wide text-celebra-dark/55">
                        {tpl.categorySlug}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {!filteredTemplates.length && (
              <p className="rounded-xl border border-dashed border-celebra-dark/20 px-4 py-6 text-center text-sm text-celebra-dark/65">
                {t('editor.templateEmpty')}
              </p>
            )}
          </div>
        )}
      </section>

      <CategoryForm
        category={category}
        value={details}
        onChange={setDetails}
        errors={fieldErrors}
      />

      <section className="card space-y-4 p-6">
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
          <p className="mt-1 text-xs text-celebra-dark/70">{t('editor.mapHint')}</p>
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
          <div className="flex gap-2">
            <input
              id="mapsLink"
              className="input"
              value={linkValue}
              onChange={(e) => setLinkValue(e.target.value)}
              placeholder={t('editor.linkPlaceholder')}
            />
            <button
              type="button"
              className="btn-outline shrink-0"
              onClick={handleMapsLink}
              disabled={linkBusy || !linkValue.trim()}
            >
              {linkBusy ? <Loader className="animate-spin" size={15} /> : <Link2 size={15} />}
              {t('editor.useLink')}
            </button>
          </div>
        </Field>

        {locationNote && <p className="text-sm text-celebra-dark/70">{locationNote}</p>}
      </section>

      <section className="card space-y-4 p-6">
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
              <p className="mt-1 text-xs text-celebra-dark/70">
                {t('editor.photosCount', { count: files.length })}
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm text-celebra-dark/70">{t('editor.galleryHint')}</p>
        )}
      </section>

      <section className="card space-y-4 p-6">
        <h2 className="font-semibold">🎵 {t('music.sectionTitle')}</h2>
        <p className="text-sm text-celebra-dark/75">{t('music.sectionHint')}</p>

        <div>
          <label htmlFor="musicFile" className="label">
            {t('music.import')}
          </label>
          <input
            id="musicFile"
            type="file"
            accept={AUDIO_TYPES.join(',')}
            className="input"
            onChange={(e) => handleMusicSelect(e.target.files?.[0])}
          />
          <p className="mt-1 text-xs text-celebra-dark/70">{t('music.formats', { max: MAX_AUDIO_SIZE_MB })}</p>
        </div>

        <div>
          <label htmlFor="musicLink" className="label">
            {t('music.linkLabel')}
          </label>
          <div className="flex gap-2">
            <input
              id="musicLink"
              className="input"
              value={musicLink}
              onChange={(e) => setMusicLink(e.target.value)}
              placeholder={t('music.linkPlaceholder')}
            />
            <button
              type="button"
              className="btn-outline shrink-0"
              onClick={handleMusicLink}
              disabled={!musicLink.trim()}
            >
              <Link2 size={15} />
              {t('music.useLink')}
            </button>
          </div>
        </div>

        {musicError && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {musicError}
          </p>
        )}

        {musicPreview && !musicRemove ? (
          <div className="space-y-3 rounded-xl border border-celebra-dark/20 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-2 truncate text-sm font-medium">
                <Music size={15} className="shrink-0 text-celebra-gold" />
                <span className="truncate">{musicMeta?.filename || t('music.selected')}</span>
              </p>
              {musicMeta?.duration ? (
                <span className="shrink-0 text-xs text-celebra-dark/70">
                  {formatDuration(musicMeta.duration)}
                </span>
              ) : null}
            </div>
            <audio controls src={musicPreview} className="w-full" preload="metadata" />
            <div className="flex flex-wrap gap-2">
              <label htmlFor="musicFile" className="btn-outline cursor-pointer">
                <Upload size={15} />
                {t('music.replace')}
              </label>
              <button
                type="button"
                className="btn-outline text-red-600"
                onClick={handleMusicRemove}
              >
                <Trash2 size={15} />
                {t('music.remove')}
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-celebra-dark/70">{t('music.none')}</p>
        )}
      </section>

      <section className="card space-y-4 p-6">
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
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.publishNow}
              onChange={(e) => setForm((f) => ({ ...f, publishNow: e.target.checked }))}
            />
            {t('editor.publishNow')}
          </label>
        )}
      </section>

      <div className="flex justify-end gap-3">
        <button type="button" className="btn-outline" onClick={onCancel} disabled={submitting}>
          {t('editor.cancel')}
        </button>
        <button type="submit" className="btn-primary" disabled={submitting}>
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

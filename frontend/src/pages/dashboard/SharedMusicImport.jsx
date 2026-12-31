import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, FolderOpen, Loader2, Music, Upload } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { eventService } from '../../services/event.service.js';
import { getErrorMessage } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { AUDIO_ACCEPT, MAX_AUDIO_SIZE_MB } from '../../utils/constants.js';
import { normalizeAudioFile, readAudioDuration } from '../../lib/audioFile.js';
import { readSharedAudioFile } from '../../lib/sharedAudio.js';

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function audioErrorKey(error) {
  if (error === 'tooLarge') return 'music.tooLarge';
  if (error === 'empty') return 'music.emptyFile';
  return 'music.invalidType';
}

export default function SharedMusicImport() {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const previewUrlRef = useRef('');

  const [phase, setPhase] = useState('loading');
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [duration, setDuration] = useState(null);
  const [events, setEvents] = useState([]);
  const [eventId, setEventId] = useState('');
  const [eventsLoading, setEventsLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const applyFile = async (candidate, activeRef) => {
    const normalized = normalizeAudioFile(candidate);
    if (!normalized.ok) {
      if (activeRef.current) {
        setPhase('invalid');
        setError(t(audioErrorKey(normalized.error), { max: MAX_AUDIO_SIZE_MB }));
      }
      return;
    }

    const nextPreview = URL.createObjectURL(normalized.file);
    if (activeRef.current) {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = nextPreview;
      setFile(normalized.file);
      setPreviewUrl(nextPreview);
      setDuration(null);
      setPhase('ready');
      setError('');
    } else {
      URL.revokeObjectURL(nextPreview);
    }

    const nextDuration = await readAudioDuration(normalized.file);
    if (activeRef.current) setDuration(nextDuration);
  };

  useEffect(() => {
    const activeRef = { current: true };

    eventService
      .list()
      .then((list) => {
        if (!activeRef.current) return;
        setEvents(list);
        setEventId(list[0]?._id || '');
      })
      .catch((err) => {
        if (activeRef.current) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (activeRef.current) setEventsLoading(false);
      });

    readSharedAudioFile()
      .then((sharedFile) => {
        if (!activeRef.current) return;
        if (!sharedFile) {
          setPhase('empty');
          return;
        }
        return applyFile(sharedFile, activeRef);
      })
      .catch(() => {
        if (activeRef.current) setPhase('empty');
      });

    return () => {
      activeRef.current = false;
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChooseFile = async (event) => {
    const candidate = event.target.files?.[0];
    event.target.value = '';
    if (!candidate) return;
    setError('');
    await applyFile(candidate, { current: true });
  };

  const handleImport = async () => {
    if (!file || !eventId || uploading) return;
    setUploading(true);
    setError('');
    try {
      const nextDuration = duration ?? (await readAudioDuration(file));
      await eventService.uploadMusic(eventId, {
        file,
        filename: file.name,
        mimeType: file.type,
        duration: nextDuration,
      });
      toast.success(t('sharedMusic.success'));
      navigate(`/dashboard/evenements/${eventId}`);
    } catch (err) {
      setError(getErrorMessage(err));
      setUploading(false);
    }
  };

  const renderFallback = (message) => (
    <div className="space-y-4">
      <p className="rounded-card border border-line bg-surface/85 px-4 py-3 text-sm text-muted">
        {message}
      </p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          className="btn-primary"
          onClick={() => fileInputRef.current?.click()}
        >
          <FolderOpen size={16} /> {t('sharedMusic.chooseAnother')}
        </button>
        <Link to="/dashboard" className="btn-outline">
          {t('sharedMusic.backDashboard')}
        </Link>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept={AUDIO_ACCEPT}
        className="hidden"
        onChange={handleChooseFile}
      />
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div>
        <Link
          to="/dashboard"
          className="mb-4 inline-flex min-h-[44px] items-center gap-1 text-sm text-muted hover:text-ink"
        >
          <ArrowLeft size={15} /> {t('sharedMusic.backDashboard')}
        </Link>
        <h1 className="font-display text-4xl font-bold text-ink">{t('sharedMusic.title')}</h1>
        <p className="mt-2 text-sm text-muted">{t('sharedMusic.intro')}</p>
      </div>

      {phase === 'loading' && (
        <div className="flex items-center gap-2 rounded-card border border-line bg-surface/85 px-4 py-4 text-muted">
          <Loader2 className="animate-spin" size={18} /> {t('sharedMusic.loading')}
        </div>
      )}

      {(phase === 'empty' || phase === 'invalid') &&
        renderFallback(phase === 'invalid' ? error : t('sharedMusic.noFile'))}

      {phase === 'ready' && file && (
        <div className="space-y-5 rounded-card border border-line bg-surface/85 p-4 shadow-card backdrop-blur-glass sm:p-6">
          <div className="rounded-xl border border-line p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="flex min-w-0 items-center gap-2 text-sm font-semibold">
                <Music size={16} className="shrink-0 text-gold" />
                <span className="truncate">{file.name}</span>
              </p>
              {duration ? (
                <span className="shrink-0 text-xs text-muted">{formatDuration(duration)}</span>
              ) : null}
            </div>
            <audio controls src={previewUrl} className="mt-3 h-11 w-full" preload="metadata" />
            <p className="mt-2 text-xs text-muted">
              {t('music.formats', { max: MAX_AUDIO_SIZE_MB })}
            </p>
          </div>

          <div>
            <label htmlFor="sharedMusicEvent" className="label">
              {t('sharedMusic.chooseEvent')}
            </label>
            {eventsLoading ? (
              <p className="flex items-center gap-2 text-sm text-muted">
                <Loader2 className="animate-spin" size={16} /> {t('sharedMusic.loading')}
              </p>
            ) : events.length ? (
              <select
                id="sharedMusicEvent"
                className="input"
                value={eventId}
                onChange={(event) => setEventId(event.target.value)}
              >
                {events.map((event) => (
                  <option key={event._id} value={event._id}>
                    {event.title}
                  </option>
                ))}
              </select>
            ) : (
              <div className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">
                <p>{t('sharedMusic.noEvents')}</p>
                <Link to="/dashboard/creer" className="mt-2 inline-flex font-semibold text-gold">
                  {t('sharedMusic.createEvent')}
                </Link>
              </div>
            )}
          </div>

          {error && (
            <p role="alert" className="rounded-card border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
              {error}
            </p>
          )}

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              className="btn-primary flex-1"
              onClick={handleImport}
              disabled={!eventId || events.length === 0 || uploading}
            >
              {uploading ? <Loader2 className="animate-spin" size={16} /> : <Upload size={16} />}
              {uploading ? t('sharedMusic.importing') : t('sharedMusic.import')}
            </button>
            <button
              type="button"
              className="btn-outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
            >
              <FolderOpen size={16} /> {t('sharedMusic.chooseAnother')}
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept={AUDIO_ACCEPT}
            className="hidden"
            onChange={handleChooseFile}
          />
        </div>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Play, Pause, Volume2, VolumeX, Music } from 'lucide-react';
import { useTranslation } from 'react-i18next';

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

/**
 * Lecteur audio de la musique d'ambiance.
 * Aucune lecture automatique : l'invite demarre volontairement la musique.
 */
export default function AudioPlayer({ src, title }) {
  const { t } = useTranslation();
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [current, setCurrent] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    setPlaying(false);
    setCurrent(0);
    setDuration(0);
  }, [src]);

  if (!src) return null;

  const toggle = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      if (audio.paused) await audio.play();
      else audio.pause();
    } catch {
      setPlaying(false);
    }
  };

  const seek = (value) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = value;
    setCurrent(value);
  };

  const progress = duration > 0 ? (current / duration) * 100 : 0;

  return (
    <div className="mx-auto w-full max-w-md rounded-card border border-line bg-surface/90 p-4 shadow-card backdrop-blur-glass">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const value = e.currentTarget.duration;
          setDuration(Number.isFinite(value) ? value : 0);
        }}
        onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrent(0);
        }}
      />

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? t('music.pause') : t('music.play')}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold text-paper transition hover:bg-gold-light"
        >
          {playing ? <Pause size={20} /> : <Play size={20} className="ml-0.5" />}
        </button>

        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 truncate text-sm font-semibold">
            <Music size={14} className="shrink-0 text-gold" />
            <span className="truncate">{title || t('music.play')}</span>
          </p>
          <p className="mt-0.5 text-sm text-muted">
            {formatTime(current)} / {formatTime(duration)}
          </p>
        </div>

        <div className="hidden items-center gap-2 sm:flex">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? t('music.unmute') : t('music.mute')}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-muted hover:text-ink"
          >
            {muted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={muted ? 0 : volume}
            onChange={(e) => {
              const value = Number(e.target.value);
              setVolume(value);
              setMuted(value === 0);
            }}
            aria-label={t('music.volume')}
            className="w-20 accent-[var(--gold)]"
          />
        </div>
      </div>

      <input
        type="range"
        min="0"
        max={duration || 0}
        step="0.1"
        value={Math.min(current, duration || 0)}
        onChange={(e) => seek(Number(e.target.value))}
        aria-label={t('music.progress')}
        className="mt-4 min-h-[44px] w-full accent-[var(--gold)]"
        style={{ backgroundSize: `${progress}%` }}
      />
    </div>
  );
}

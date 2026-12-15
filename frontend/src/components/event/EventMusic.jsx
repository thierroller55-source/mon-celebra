import { useCallback, useEffect, useRef, useState } from 'react';
import { Music, Volume2, VolumeX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { publicService } from '../../services/public.service.js';

const TARGET_VOLUME = 0.6;
const FADE_MS = 1500;
const MUTE_KEY = 'moncelebra:music-muted';

function readMutedPreference() {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveMutedPreference(value) {
  try {
    window.localStorage.setItem(MUTE_KEY, value ? '1' : '0');
  } catch {
    // Stockage indisponible (navigation privee) : la preference reste en memoire.
  }
}

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
}

function detectDevice() {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  if (window.matchMedia?.('(pointer: coarse)').matches) return 'mobile';
  return 'desktop';
}

/**
 * Musique d'ambiance de la page publique.
 *
 * Strategie :
 * 1. tentative de lecture automatique avec fondu ;
 * 2. si bloquee, ecran "Ouvrir l'invitation" et lecture sur le premier geste ;
 * 3. bouton flottant pour couper/retablir le son, avec preference persistee.
 */
export default function EventMusic({ src, slug, title }) {
  const { t } = useTranslation();
  const audioRef = useRef(null);
  const fadeTimer = useRef(null);
  const playedRef = useRef(false);
  const blockedRef = useRef(false);
  const resumeRef = useRef(false);
  const unavailableRef = useRef(false);
  const mutedRef = useRef(typeof window !== 'undefined' ? readMutedPreference() : false);

  const [muted, setMuted] = useState(mutedRef.current);
  const [playing, setPlaying] = useState(false);
  const [showOpening, setShowOpening] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  const track = useCallback(
    (type) => {
      if (!slug) return;
      publicService.trackMusicEvent(slug, { type, device: detectDevice() });
    },
    [slug],
  );

  const fadeTo = useCallback((target, duration = FADE_MS) => {
    const audio = audioRef.current;
    if (!audio) return;

    if (fadeTimer.current) window.clearInterval(fadeTimer.current);
    const from = Number(audio.volume) || 0;
    const to = Math.max(0, Math.min(1, target));

    if (prefersReducedMotion() || duration <= 0) {
      audio.volume = to;
      return;
    }

    const startedAt = performance.now();
    fadeTimer.current = window.setInterval(() => {
      const ratio = Math.min(1, (performance.now() - startedAt) / duration);
      audio.volume = from + (to - from) * ratio;
      if (ratio >= 1) {
        window.clearInterval(fadeTimer.current);
        fadeTimer.current = null;
      }
    }, 40);
  }, []);

  const markPlaying = useCallback(
    (source) => {
      const firstPlay = !playedRef.current;
      playedRef.current = true;
      blockedRef.current = false;
      setPlaying(true);
      setShowOpening(false);
      setShowControls(true);
      setUnavailable(false);
      unavailableRef.current = false;

      if (!mutedRef.current) fadeTo(TARGET_VOLUME);
      else if (audioRef.current) audioRef.current.volume = 0;

      if (firstPlay || source === 'resume_visible') track(source);
    },
    [fadeTo, track],
  );

  const attemptPlay = useCallback(
    (source) => {
      const audio = audioRef.current;
      if (!audio || unavailableRef.current) return;

      audio.volume = 0;
      audio.muted = mutedRef.current;

      let promise;
      try {
        promise = audio.play();
      } catch {
        unavailableRef.current = true;
        setUnavailable(true);
        track('error');
        return;
      }

      if (!promise?.then) {
        markPlaying(source);
        return;
      }

      promise
        .then(() => markPlaying(source))
        .catch((error) => {
          if (error?.name === 'AbortError') return;
          if (error?.name === 'NotAllowedError') {
            blockedRef.current = true;
            setShowOpening(true);
            setShowControls(true);
            track('autoplay_blocked');
            return;
          }
          unavailableRef.current = true;
          setUnavailable(true);
          setShowControls(false);
          track('error');
        });
    },
    [markPlaying, track],
  );

  const playFromGesture = useCallback(
    (source) => {
      const audio = audioRef.current;
      if (!audio || unavailableRef.current) return;

      blockedRef.current = false;
      setShowOpening(false);
      setShowControls(true);
      audio.volume = 0;
      audio.muted = mutedRef.current;

      let promise;
      try {
        promise = audio.play();
      } catch {
        unavailableRef.current = true;
        setUnavailable(true);
        setShowControls(false);
        track('error');
        return;
      }

      if (!promise?.then) {
        markPlaying(source);
        return;
      }

      promise
        .then(() => markPlaying(source))
        .catch(() => {
          unavailableRef.current = true;
          setUnavailable(true);
          setShowControls(false);
          track('error');
        });
    },
    [markPlaying, track],
  );

  useEffect(() => {
    if (!src) return undefined;

    const audio = audioRef.current;
    if (!audio) return undefined;

    playedRef.current = false;
    blockedRef.current = false;
    resumeRef.current = false;
    setPlaying(false);
    setShowOpening(false);
    setShowControls(false);
    setUnavailable(false);
    unavailableRef.current = false;
    audio.setAttribute('playsinline', '');
    audio.setAttribute('webkit-playsinline', '');
    audio.volume = 0;
    audio.muted = mutedRef.current;

    const saveData = navigator.connection?.saveData === true;
    if (saveData) {
      blockedRef.current = true;
      setShowOpening(true);
      setShowControls(true);
      track('autoplay_blocked');
    } else {
      attemptPlay('autoplay_success');
    }

    return () => {
      if (fadeTimer.current) window.clearInterval(fadeTimer.current);
      fadeTimer.current = null;
      audio.pause();
    };
  }, [src, attemptPlay, track]);

  useEffect(() => {
    const handler = (event) => {
      if (!blockedRef.current || playedRef.current) return;

      const target = event.target;
      if (target instanceof Element) {
        if (target.closest('[data-music-skip]')) return;
        if (target.closest('[data-music-play]')) return;
      }

      if (event.type === 'keydown') {
        if (event.metaKey || event.ctrlKey || event.altKey) return;
        if (['Shift', 'Control', 'Alt', 'Meta', 'Tab', 'Escape'].includes(event.key)) return;
      }

      playFromGesture('gesture_fallback');
    };

    window.addEventListener('pointerup', handler);
    window.addEventListener('touchend', handler);
    window.addEventListener('keydown', handler);
    return () => {
      window.removeEventListener('pointerup', handler);
      window.removeEventListener('touchend', handler);
      window.removeEventListener('keydown', handler);
    };
  }, [playFromGesture]);

  useEffect(() => {
    const handler = () => {
      const audio = audioRef.current;
      if (!audio) return;

      if (document.hidden) {
        if (!audio.paused) {
          resumeRef.current = true;
          audio.pause();
        }
        return;
      }

      if (resumeRef.current) {
        resumeRef.current = false;
        attemptPlay('resume_visible');
      }
    };

    document.addEventListener('visibilitychange', handler);
    return () => document.removeEventListener('visibilitychange', handler);
  }, [attemptPlay]);

  const toggleMuted = () => {
    const audio = audioRef.current;
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    saveMutedPreference(next);

    if (audio) {
      audio.muted = next;
      if (next) {
        fadeTo(0, 200);
      } else if (!audio.paused) {
        audio.volume = 0;
        fadeTo(TARGET_VOLUME, 200);
      } else {
        audio.volume = TARGET_VOLUME;
      }
    }

    track(next ? 'mute' : 'unmute');
  };

  const handleFloatingClick = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      if (mutedRef.current) {
        mutedRef.current = false;
        setMuted(false);
        saveMutedPreference(false);
        audio.muted = false;
      }
      playFromGesture('open_click');
      return;
    }

    toggleMuted();
  };

  const handleSkip = (event) => {
    event.preventDefault();
    event.stopPropagation();
    blockedRef.current = false;
    setShowOpening(false);
    setShowControls(true);
    track('skip');
  };

  const handleOpen = (event) => {
    event.preventDefault();
    event.stopPropagation();
    playFromGesture('open_click');
  };

  if (!src) return null;

  const soundOff = muted || !playing;

  return (
    <>
      <audio
        ref={audioRef}
        src={src}
        preload="none"
        loop
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => {
          unavailableRef.current = true;
          setUnavailable(true);
          setShowControls(false);
          setShowOpening(false);
          track('error');
        }}
      />

      {unavailable && (
        <p
          className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-30 w-[calc(100%-1.5rem)] max-w-sm -translate-x-1/2 rounded-full bg-celebra-night/90 px-4 py-2 text-center text-sm text-white shadow-lg"
          role="status"
        >
          {t('music.unavailable')}
        </p>
      )}

      {showOpening && !unavailable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-celebra-night/85 px-6 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl bg-celebra-paper p-6 text-center shadow-2xl sm:p-7">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-celebra-gold/15 text-celebra-gold">
              <Music size={26} />
            </span>
            <h2 className="mt-4 font-heading text-2xl font-semibold text-celebra-night">
              {t('music.openingTitle')}
            </h2>
            <p className="mt-2 text-sm text-celebra-dark/75">
              {t('music.openingText', { title: title || '' })}
            </p>
            <button
              type="button"
              className="btn-primary mt-6 w-full"
              data-music-play
              onPointerDown={(event) => event.stopPropagation()}
              onTouchStart={(event) => event.stopPropagation()}
              onClick={handleOpen}
            >
              <Music size={16} /> {t('music.openInvitation')}
            </button>
            <button
              type="button"
              className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center px-3 text-sm text-celebra-dark/75 hover:text-celebra-dark"
              data-music-skip
              onPointerDown={(event) => {
                event.stopPropagation();
                blockedRef.current = false;
              }}
              onTouchStart={(event) => {
                event.stopPropagation();
                blockedRef.current = false;
              }}
              onClick={handleSkip}
            >
              {t('music.continueWithout')}
            </button>
          </div>
        </div>
      )}

      {showControls && !unavailable && (
        <button
          type="button"
          onClick={handleFloatingClick}
          aria-label={
            playing
              ? muted
                ? t('music.unmute')
                : t('music.mute')
              : t('music.play')
          }
          className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-[calc(1rem+env(safe-area-inset-right))] z-40 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-celebra-night/90 text-white shadow-lg backdrop-blur transition hover:bg-celebra-night"
        >
          {playing ? (
            soundOff ? (
              <VolumeX size={19} />
            ) : (
              <Volume2 size={19} />
            )
          ) : (
            <Music size={19} />
          )}
        </button>
      )}
    </>
  );
}

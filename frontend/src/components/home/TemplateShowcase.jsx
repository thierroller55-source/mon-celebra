import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Crown } from 'lucide-react';
import { templateService } from '../../services/template.service.js';
import { useLocalePath } from '../../context/LocaleContext.jsx';

const LOOP_GAP = 12;
const AUTO_SCROLL_SPEED = 0.055;

function interleaveByCategory(templates) {
  const groups = new Map();
  for (const template of templates) {
    if (!groups.has(template.categorySlug)) groups.set(template.categorySlug, []);
    groups.get(template.categorySlug).push(template);
  }

  const values = [...groups.values()];
  const longest = values.reduce((max, group) => Math.max(max, group.length), 0);
  const ordered = [];
  for (let index = 0; index < longest; index += 1) {
    for (const group of values) {
      if (group[index]) ordered.push(group[index]);
    }
  }
  return ordered;
}

function SkeletonCard() {
  return (
    <div className="w-36 shrink-0 animate-pulse">
      <div className="aspect-[3/4] rounded-xl bg-celebra-dark/10" />
      <div className="mt-2 h-3 w-4/5 rounded bg-celebra-dark/10" />
      <div className="mt-1.5 h-2.5 w-1/2 rounded bg-celebra-dark/10" />
    </div>
  );
}

function TemplateCard({ template, lp, duplicate = false }) {
  return (
    <Link
      to={lp(
        `/dashboard/creer/${template.categorySlug}?template=${encodeURIComponent(template._id)}`,
      )}
      className="group w-36 shrink-0 select-none focus-visible:rounded-xl"
      title={`Utiliser le modèle ${template.name}`}
      tabIndex={duplicate ? -1 : undefined}
    >
      <span className="relative block aspect-[3/4] overflow-hidden rounded-xl border border-celebra-dark/15 bg-celebra-dark/5 shadow-sm transition duration-300 group-hover:-translate-y-1.5 group-hover:border-celebra-gold/70 group-hover:shadow-xl">
        {template.thumbnail ? (
          <img
            src={template.thumbnail}
            alt={duplicate ? '' : template.name}
            loading="lazy"
            draggable={false}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <span
            className="block h-full w-full"
            style={{
              background: `linear-gradient(135deg, ${
                template.layout?.primaryColor || '#B08D57'
              }, ${template.layout?.secondaryColor || '#1F2937'})`,
            }}
          />
        )}

        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-celebra-dark shadow-sm">
          {template.isPremium ? (
            <>
              <Crown size={10} className="text-celebra-gold" /> Premium
            </>
          ) : (
            'Gratuit'
          )}
        </span>

        <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-celebra-night/90 via-celebra-night/10 to-transparent opacity-0 transition duration-300 group-hover:opacity-100" />
        <span className="pointer-events-none absolute inset-x-0 bottom-0 translate-y-2 px-3 pb-3 text-xs font-semibold text-white opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          Voir ce modèle
        </span>
      </span>

      <span className="mt-2 block truncate text-xs font-semibold text-celebra-dark">
        {template.name}
      </span>
      <span className="mt-0.5 block truncate text-[10px] uppercase tracking-wide text-celebra-dark/55">
        {template.categorySlug.replace(/-/g, ' ')}
      </span>
    </Link>
  );
}

export default function TemplateShowcase() {
  const lp = useLocalePath();
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [edges, setEdges] = useState({ prev: false, next: false });

  const scrollRef = useRef(null);
  const firstCopyRef = useRef(null);
  const manualTimerRef = useRef(null);
  const loopWidthRef = useRef(0);
  const pausedRef = useRef(false);
  const pauseSourcesRef = useRef(new Set());
  const dragRef = useRef({
    active: false,
    pointerId: null,
    startX: 0,
    startScroll: 0,
    moved: false,
  });

  useEffect(() => {
    let active = true;
    templateService
      .list()
      .then((list) => {
        if (active) setTemplates(list);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const orderedTemplates = useMemo(() => interleaveByCategory(templates), [templates]);

  const syncPaused = useCallback(() => {
    pausedRef.current = pauseSourcesRef.current.size > 0 || document.hidden;
  }, []);

  const holdScroll = useCallback(
    (source) => {
      pauseSourcesRef.current.add(source);
      syncPaused();
    },
    [syncPaused],
  );

  const releaseScroll = useCallback(
    (source) => {
      pauseSourcesRef.current.delete(source);
      syncPaused();
    },
    [syncPaused],
  );

  const updateEdges = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;
    const prev = element.scrollLeft > 4;
    const next = element.scrollLeft + element.clientWidth < element.scrollWidth - 4;
    setEdges((current) =>
      current.prev === prev && current.next === next ? current : { prev, next },
    );
  }, []);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) holdScroll('hidden');
      else releaseScroll('hidden');
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (manualTimerRef.current) window.clearTimeout(manualTimerRef.current);
    };
  }, [holdScroll, releaseScroll]);

  useEffect(() => {
    if (loading || orderedTemplates.length < 2) return undefined;
    const element = scrollRef.current;
    const firstCopy = firstCopyRef.current;
    if (!element || !firstCopy) return undefined;

    const measure = () => {
      loopWidthRef.current = firstCopy.getBoundingClientRect().width + LOOP_GAP;
      updateEdges();
    };

    measure();
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(firstCopy);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [loading, orderedTemplates.length, updateEdges]);

  useEffect(() => {
    if (loading || orderedTemplates.length < 2) return undefined;
    const element = scrollRef.current;
    if (!element) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    let frame = 0;
    let last = performance.now();
    const tick = (now) => {
      const delta = Math.min(50, now - last);
      last = now;
      if (!pausedRef.current) {
        const loopWidth = loopWidthRef.current;
        if (loopWidth > 0 && element.scrollLeft >= loopWidth) {
          element.scrollLeft -= loopWidth;
        } else {
          element.scrollLeft += AUTO_SCROLL_SPEED * delta;
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [loading, orderedTemplates.length]);

  const scrollByPage = (direction) => {
    const element = scrollRef.current;
    if (!element) return;
    holdScroll('manual');
    if (manualTimerRef.current) window.clearTimeout(manualTimerRef.current);
    manualTimerRef.current = window.setTimeout(() => {
      releaseScroll('manual');
      manualTimerRef.current = null;
    }, 700);
    const amount = Math.max(288, Math.round(element.clientWidth * 0.72));
    element.scrollBy({ left: direction * amount, behavior: 'smooth' });
  };

  const handlePointerDown = (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    const element = scrollRef.current;
    if (!element) return;
    dragRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startScroll: element.scrollLeft,
      moved: false,
    };
    holdScroll('drag');
    try {
      element.setPointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    const element = scrollRef.current;
    if (!drag.active || !element || event.pointerType !== 'mouse') return;
    const distance = event.clientX - drag.startX;
    if (Math.abs(distance) > 5) drag.moved = true;
    if (drag.moved) {
      event.preventDefault();
      element.scrollLeft = drag.startScroll - distance;
    }
  };

  const endPointerDrag = (event) => {
    const drag = dragRef.current;
    const element = scrollRef.current;
    if (!drag.active) return;
    if (element && drag.pointerId !== null) {
      try {
        element.releasePointerCapture(drag.pointerId);
      } catch {
        /* ignore */
      }
    }
    drag.active = false;
    drag.pointerId = null;
    if (event?.pointerType === 'mouse') releaseScroll('drag');
  };

  const handleClickCapture = (event) => {
    if (!dragRef.current.moved) return;
    event.preventDefault();
    event.stopPropagation();
    dragRef.current.moved = false;
  };

  if (!loading && !orderedTemplates.length) return null;

  return (
    <section
      className="border-b border-celebra-dark/10 bg-celebra-paper/70"
      aria-labelledby="home-template-showcase-title"
    >
      <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-celebra-gold">
              Aperçu des modèles
            </p>
            <h2 id="home-template-showcase-title" className="mt-1 text-xl font-bold sm:text-2xl">
              Un style pour chaque événement
            </h2>
          </div>

          {!loading && (
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-celebra-dark/5 px-3 py-1 text-xs font-medium text-celebra-dark/70">
                {orderedTemplates.length} modèles
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => scrollByPage(-1)}
                  disabled={!edges.prev}
                  aria-label="Afficher les modèles précédents"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-celebra-dark/15 bg-white/80 text-celebra-dark shadow-sm transition hover:border-celebra-gold/70 hover:text-celebra-gold disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => scrollByPage(1)}
                  disabled={!edges.next}
                  aria-label="Afficher les modèles suivants"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-celebra-dark/15 bg-white/80 text-celebra-dark shadow-sm transition hover:border-celebra-gold/70 hover:text-celebra-gold disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          )}
        </div>

        <div
          ref={scrollRef}
          onScroll={updateEdges}
          onMouseEnter={() => holdScroll('hover')}
          onMouseLeave={() => releaseScroll('hover')}
          onFocusCapture={() => holdScroll('focus')}
          onBlurCapture={() => releaseScroll('focus')}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endPointerDrag}
          onPointerCancel={endPointerDrag}
          onDragStart={(event) => event.preventDefault()}
          onTouchStart={() => holdScroll('touch')}
          onTouchEnd={() => releaseScroll('touch')}
          onTouchCancel={() => releaseScroll('touch')}
          onClickCapture={handleClickCapture}
          className="-mx-4 flex cursor-grab gap-3 overflow-x-auto px-4 pb-4 active:cursor-grabbing [scrollbar-width:none] [touch-action:pan-x] [&::-webkit-scrollbar]:hidden"
          aria-label="Aperçu horizontal des modèles d'invitation"
        >
          {loading ? (
            Array.from({ length: 8 }, (_, index) => <SkeletonCard key={index} />)
          ) : (
            <>
              <div ref={firstCopyRef} className="flex shrink-0 gap-3">
                {orderedTemplates.map((template) => (
                  <TemplateCard key={template._id} template={template} lp={lp} />
                ))}
              </div>
              <div className="flex shrink-0 gap-3" aria-hidden="true">
                {orderedTemplates.map((template) => (
                  <TemplateCard
                    key={`${template._id}-loop`}
                    template={template}
                    lp={lp}
                    duplicate
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {!loading && (
          <p className="text-center text-[11px] text-celebra-dark/55">
            Faites glisser pour explorer. Le défilement se met en pause au survol.
          </p>
        )}
      </div>
    </section>
  );
}

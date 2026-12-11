import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Crown } from 'lucide-react';
import { templateService } from '../../services/template.service.js';
import { useLocalePath } from '../../context/LocaleContext.jsx';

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

export default function TemplateShowcase() {
  const lp = useLocalePath();
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);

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
            <span className="rounded-full bg-celebra-dark/5 px-3 py-1 text-xs font-medium text-celebra-dark/70">
              {orderedTemplates.length} modèles
            </span>
          )}
        </div>

        <div
          className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          aria-label="Aperçu horizontal des modèles d'invitation"
        >
          {loading
            ? Array.from({ length: 8 }, (_, index) => <SkeletonCard key={index} />)
            : orderedTemplates.map((template) => (
                <Link
                  key={template._id}
                  to={lp(
                    `/dashboard/creer/${template.categorySlug}?template=${encodeURIComponent(template._id)}`,
                  )}
                  className="group w-36 shrink-0 snap-start focus-visible:rounded-xl"
                  title={`Utiliser le modèle ${template.name}`}
                >
                  <span className="relative block aspect-[3/4] overflow-hidden rounded-xl border border-celebra-dark/15 bg-celebra-dark/5 shadow-sm transition duration-300 group-hover:-translate-y-1.5 group-hover:border-celebra-gold/70 group-hover:shadow-xl">
                    {template.thumbnail ? (
                      <img
                        src={template.thumbnail}
                        alt={template.name}
                        loading="lazy"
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
              ))}
        </div>

        {!loading && (
          <p className="text-center text-[11px] text-celebra-dark/55">
            Faites glisser horizontalement pour découvrir tous les modèles.
          </p>
        )}
      </div>
    </section>
  );
}

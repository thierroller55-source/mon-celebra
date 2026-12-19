import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { categoryService } from '../../services/category.service.js';
import { getErrorMessage } from '../../services/api.js';
import GlassCard from '../../components/design-system/GlassCard.jsx';

export default function ChooseCategory() {
  const { t } = useTranslation();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    categoryService
      .list()
      .then((list) => active && setCategories(list))
      .catch((err) => active && setError(getErrorMessage(err)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto w-full max-w-5xl">
      <h1 className="mb-2 text-3xl font-bold">{t('chooseCategory.title')}</h1>
      <p className="mb-6 text-muted">{t('chooseCategory.subtitle')}</p>

      {error && (
        <p role="alert" className="mb-4 rounded-card border border-danger/30 bg-danger/10 px-4 py-3 text-danger">
          {error}
        </p>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-3 py-16 text-muted">
          <Loader2 className="animate-spin" aria-hidden="true" />
          <span>{t('common.loading')}</span>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => (
            <Link
              key={category.slug}
              to={`/dashboard/creer/${category.slug}`}
              className="block focus-visible:rounded-card"
            >
              <GlassCard className="flex h-full flex-col items-start gap-2 p-5 transition-transform hover:-translate-y-0.5">
                <span className="text-3xl" aria-hidden="true">
                  {category.emoji || '\u{1F38A}'}
                </span>
                <h2 className="text-2xl font-bold">{category.name}</h2>
                <p className="line-clamp-2 text-muted">
                  {category.description || t('chooseCategory.defaultDescription')}
                </p>
                <span className="mt-2 font-ui text-label font-semibold uppercase tracking-label text-gold">
                  {t('marketing.start')}
                </span>
              </GlassCard>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

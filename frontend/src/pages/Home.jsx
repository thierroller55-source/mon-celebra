import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MapPin, QrCode, Heart, Users } from 'lucide-react';
import { categoryService } from '../services/category.service.js';
import TemplateShowcase from '../components/home/TemplateShowcase.jsx';
import GlassCard from '../components/design-system/GlassCard.jsx';

const featureIcons = [QrCode, MapPin, Users, Heart];

export default function Home() {
  const { t } = useTranslation();
  const [categories, setCategories] = useState([]);
  const features = t('marketing.features', { returnObjects: true });

  useEffect(() => {
    let active = true;
    categoryService.list().then((list) => active && setCategories(list)).catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <TemplateShowcase />

      <section className="mx-auto w-full max-w-6xl px-4 py-14 text-center sm:py-20">
        <p className="mx-auto mb-4 inline-flex min-h-[44px] items-center rounded-pill border border-gold/40 bg-glass px-4 py-2 font-ui text-label font-semibold uppercase tracking-label text-gold backdrop-blur-card">
          {t('marketing.badge')}
        </p>
        <h1 className="mx-auto max-w-3xl text-4xl font-bold leading-tight sm:text-6xl">
          {t('common.tagline')}
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-muted sm:text-xl">
          {t('marketing.heroText')}
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link to="/dashboard/creer" className="btn-primary px-7 py-3">
            {t('common.createEvent')}
          </Link>
          <Link to="/connexion" className="btn-outline px-7 py-3">
            {t('marketing.adminSpace')}
          </Link>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pb-14">
        <h2 className="mb-6 text-center text-3xl font-bold">{t('marketing.chooseEvent')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((category) => (
            <GlassCard key={category.slug} className="flex flex-col items-center gap-3 p-6 text-center">
              <span className="text-4xl" aria-hidden="true">
                {category.emoji || '\u{1F38A}'}
              </span>
              <h3 className="text-2xl font-bold">{category.name}</h3>
              <Link to={`/dashboard/creer/${category.slug}`} className="btn-outline mt-2 w-full">
                {t('marketing.start')}
              </Link>
            </GlassCard>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-glass py-14 backdrop-blur-card">
        <div className="mx-auto w-full max-w-6xl px-4">
          <h2 className="mb-8 text-center text-3xl font-bold">
            {t('marketing.featuresTitle')}
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature, index) => {
              const Icon = featureIcons[index];
              return (
                <div key={feature.title} className="flex flex-col items-start gap-3">
                  <span className="rounded-2xl border border-gold/30 bg-gold/10 p-3 text-gold">
                    <Icon size={22} aria-hidden="true" />
                  </span>
                  <h3 className="text-xl font-bold">{feature.title}</h3>
                  <p className="text-muted">{feature.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

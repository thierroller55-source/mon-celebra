import { Calendar, MapPin, Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Countdown from '../components/event/Countdown.jsx';
import RsvpSection from '../components/event/RsvpSection.jsx';
import GuestbookSection from '../components/event/GuestbookSection.jsx';
import ReportButton from '../components/event/ReportButton.jsx';
import MapView from '../components/map/MapView.jsx';
import DirectionsButton from '../components/map/DirectionsButton.jsx';
import GlassCard from '../components/design-system/GlassCard.jsx';
import DetailsRenderer from './DetailsRenderer.jsx';
import { formatDate } from '../lib/date.js';
import { formatCoords, hasGeo } from '../lib/geo.js';
import { useLocale } from '../context/LocaleContext.jsx';

const VARIANTS = {
  classic: {
    hero: 'event-hero px-4 py-16 text-center sm:py-24',
    heroText: 'text-paper',
    eyebrow: 'text-paper',
    title: 'mx-auto max-w-3xl font-heading text-4xl font-bold sm:text-6xl',
    subtitle: 'mx-auto mt-4 max-w-2xl text-body text-paper',
    container: 'mx-auto w-full max-w-4xl px-4 py-10 sm:py-14',
    sectionTitle: 'mb-6 text-center font-heading text-2xl font-bold text-ink sm:text-3xl',
    background: true,
  },
  modern: {
    hero: 'event-hero px-4 py-16 text-left sm:py-24',
    heroText: 'text-paper',
    eyebrow: 'text-paper',
    title: 'max-w-3xl font-heading text-4xl font-bold leading-tight sm:text-6xl',
    subtitle: 'mt-4 max-w-2xl text-body text-paper',
    container: 'mx-auto w-full max-w-5xl px-4 py-10 sm:py-14',
    sectionTitle: 'mb-6 text-left font-heading text-2xl font-bold text-ink sm:text-3xl',
    background: true,
  },
  bold: {
    hero: 'event-hero px-4 py-20 text-center sm:py-32',
    heroText: 'text-paper',
    eyebrow: 'text-paper',
    title: 'mx-auto max-w-4xl font-heading text-4xl font-bold uppercase tracking-label sm:text-6xl',
    subtitle: 'mx-auto mt-4 max-w-3xl text-body text-paper',
    container: 'mx-auto w-full max-w-4xl px-4 py-10 sm:py-14',
    sectionTitle: 'mb-6 text-center font-heading text-2xl font-bold uppercase tracking-label text-ink sm:text-3xl',
    background: true,
  },
  elegant: {
    hero: 'event-hero px-4 py-16 text-center sm:py-24',
    heroText: 'text-paper',
    eyebrow: 'text-paper',
    title: 'mx-auto max-w-3xl font-heading text-4xl font-bold italic sm:text-6xl',
    subtitle: 'mx-auto mt-4 max-w-2xl text-body italic text-paper',
    container: 'mx-auto w-full max-w-4xl px-4 py-10 sm:py-14',
    sectionTitle: 'mb-6 text-center font-heading text-2xl font-bold text-ink sm:text-3xl',
    background: true,
  },
  minimal: {
    hero: 'border-b border-line bg-glass px-4 py-16 text-center sm:py-24',
    heroText: 'text-ink',
    eyebrow: 'text-gold',
    title: 'mx-auto max-w-3xl font-heading text-4xl font-bold sm:text-6xl',
    subtitle: 'mx-auto mt-4 max-w-2xl text-body text-muted',
    container: 'mx-auto w-full max-w-4xl px-4 py-10 sm:py-14',
    sectionTitle: 'mb-6 text-center font-heading text-2xl font-bold text-ink sm:text-3xl',
    background: false,
  },
};

const API_BASE = import.meta.env.VITE_API_URL || '/api';

function calendarUrl(slug, accessCode) {
  const suffix = accessCode ? `?code=${encodeURIComponent(accessCode)}` : '';
  return `${API_BASE}/public/events/${slug}/calendar.ics${suffix}`;
}

export default function EventTemplate({
  event,
  category = null,
  variant = 'classic',
  accessCode = '',
  preview = false,
}) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const style = VARIANTS[variant] || VARIANTS.classic;
  const design = event.design || {};
  const headline = design.customTexts?.headline || event.title;
  const locations = [event.location, ...(event.locations || [])].filter(
    (loc) =>
      loc &&
      (loc.label ||
        loc.name ||
        loc.address ||
        hasGeo(loc.latitude, loc.longitude)),
  );
  const detailsFields = category?.fieldsSchema?.fields || [];

  const themeStyle = {
    '--event-primary': design.primaryColor || 'rgb(var(--gold-rgb))',
    '--event-secondary': design.secondaryColor || 'rgb(var(--bg-rgb))',
    '--event-accent': design.primaryColor || 'rgb(var(--gold-rgb))',
  };

  return (
    <article className="event-page min-w-0" style={themeStyle}>
      {!preview && event.mainImage?.url && (
        <div className="flex justify-center bg-glass p-3">
          <img
            src={event.mainImage.url}
            alt={headline || t('publicPage.posterAlt')}
            className="max-h-[80vh] w-full rounded-card object-contain"
          />
        </div>
      )}
      <header className={style.hero}>
        <p className={`mb-3 font-ui text-label font-semibold uppercase tracking-label ${style.eyebrow}`}>
          {category?.name || event.category}
        </p>
        <h1 className={`${style.title} ${style.heroText}`}>{headline}</h1>
        {event.tagline && <p className={style.subtitle}>{event.tagline}</p>}
        {event.date && (
          <p
            className={`mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-pill px-4 font-ui text-button ${
              style.background
                ? 'border border-paper/40 bg-overlay text-paper'
                : 'badge border-line bg-gold/10 text-ink'
            }`}
          >
            <Calendar size={18} />
            {formatDate(event.date, { locale, withWeekday: true })}
            {event.startTime && ` · ${event.startTime}`}
          </p>
        )}
        {!preview && event.date && (
          <div className="mt-5">
            <a href={calendarUrl(event.slug, accessCode)} className="btn-primary">
              <Calendar size={18} />
              {t('publicPage.addToCalendar')}
            </a>
          </div>
        )}
      </header>

      <div className={style.container}>
        {!preview && event.settings?.countdownEnabled !== false && event.date && (
          <section className="mb-12">
            <Countdown date={event.date} startTime={event.startTime} />
          </section>
        )}

        {event.description && (
          <GlassCard className="mb-12 p-6 text-center sm:p-8">
            <p className="whitespace-pre-line text-body text-muted">{event.description}</p>
          </GlassCard>
        )}

        <DetailsRenderer fields={detailsFields} details={event.details || {}} />

        {event.program?.length > 0 && (
          <section className="mb-12">
            <h2 className={style.sectionTitle}>{t('publicPage.program')}</h2>
            <ol className="space-y-4">
              {event.program.map((item, index) => (
                <GlassCard as="li" key={index} className="flex items-start gap-4 p-5">
                  {item.time && (
                    <span className="badge shrink-0 border-line bg-gold/10 text-ink">
                      <Clock size={16} />
                      {item.time}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-body font-semibold text-ink">{item.title}</p>
                    {item.description && (
                      <p className="text-body text-muted">{item.description}</p>
                    )}
                  </div>
                </GlassCard>
              ))}
            </ol>
          </section>
        )}

        {locations.length > 0 && (
          <section className="mb-12">
            <h2 className={style.sectionTitle}>{t('publicPage.location')}</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              {locations.map((loc, index) => {
                const positioned = hasGeo(loc.latitude, loc.longitude);
                const title =
                  loc.label || loc.name || loc.address || t('publicPage.location');

                return (
                  <GlassCard key={index} className="flex flex-col gap-3 p-5">
                    <div className="flex items-center gap-2">
                      <MapPin size={22} className="shrink-0 text-gold" />
                      <p className="text-body font-semibold text-ink">{title}</p>
                    </div>
                    {loc.name && loc.label && (
                      <p className="text-body text-muted">{loc.name}</p>
                    )}
                    {loc.address && loc.address !== title && (
                      <p className="text-body text-muted">{loc.address}</p>
                    )}
                    {!loc.label && !loc.name && !loc.address && positioned && (
                      <p className="text-body text-muted">
                        {formatCoords(loc.latitude, loc.longitude)}
                      </p>
                    )}
                    {positioned && (
                      <MapView
                        latitude={loc.latitude}
                        longitude={loc.longitude}
                        label={loc.name || loc.label || title}
                        className="h-64"
                      />
                    )}
                    {!preview && <DirectionsButton location={loc} className="mt-1" />}
                  </GlassCard>
                );
              })}
            </div>
          </section>
        )}

        {event.gallery?.length > 0 && (
          <section className="mb-12">
            <h2 className={style.sectionTitle}>{t('publicPage.gallery')}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {event.gallery.map((photo, index) => (
                <img
                  key={index}
                  src={photo.url}
                  alt={photo.caption || t('publicPage.photoAlt', { index: index + 1 })}
                  className="aspect-square w-full rounded-card object-cover"
                  loading="lazy"
                />
              ))}
            </div>
          </section>
        )}

        {!preview && event.settings?.rsvpEnabled !== false && (
          <div className="mb-12">
            <RsvpSection slug={event.slug} stats={event.stats} />
          </div>
        )}

        {!preview && event.settings?.guestbookEnabled !== false && (
          <GuestbookSection slug={event.slug} messages={event.guestbook || []} />
        )}

        {!preview && <ReportButton eventId={event._id} />}
      </div>
    </article>
  );
}

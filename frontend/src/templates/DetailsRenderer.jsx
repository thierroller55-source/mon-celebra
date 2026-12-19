import { Clock, Mail, Phone, ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocale } from '../context/LocaleContext.jsx';
import GlassCard from '../components/design-system/GlassCard.jsx';

const WIDE_TYPES = new Set([
  'textarea',
  'gallery',
  'program',
  'contacts',
  'links',
  'speakers',
  'sections',
  'list',
  'image',
]);

const DATE_LOCALES = { fr: 'fr-FR', en: 'en-US', wo: 'fr-FR' };

function isFilled(value) {
  if (value === undefined || value === null || value === '') return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'boolean') return value;
  return true;
}

function formatDate(value, locale) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString(DATE_LOCALES[locale] || 'fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function contactHref(value) {
  if (!value) return null;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return `mailto:${value}`;
  if (/^\+?[0-9 ().-]{6,}$/.test(value)) return `tel:${value.replace(/[^+0-9]/g, '')}`;
  if (/^https?:\/\//.test(value)) return value;
  return null;
}

function ScalarValue({ field, value, locale }) {
  if (field.type === 'boolean') {
    return value ? <span className="font-semibold text-ink">{field.label}</span> : null;
  }
  if (field.type === 'date') return <span>{formatDate(value, locale)}</span>;
  if (field.type === 'select') {
    const option = (field.options || []).find((o) => o.value === value);
    return <span>{option?.label || value}</span>;
  }
  return <span>{String(value)}</span>;
}

function FieldValue({ field, value, locale }) {
  switch (field.type) {
    case 'image':
      return (
        <img
          src={value.url}
          alt={field.label}
          className="w-full rounded-card object-cover"
          loading="lazy"
        />
      );

    case 'gallery':
      return (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {value.map((image, index) => (
            <img
              key={index}
              src={image.url}
              alt={`${field.label} ${index + 1}`}
              className="aspect-square w-full rounded-card object-cover"
              loading="lazy"
            />
          ))}
        </div>
      );

    case 'list':
      return (
        <ul className="list-inside list-disc space-y-2 text-body text-muted">
          {value.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      );

    case 'program':
      return (
        <ol className="space-y-3">
          {value.map((item, index) => (
            <li key={index} className="flex items-start gap-3">
              {item.time && (
                <span className="badge shrink-0 border-line bg-gold/10 text-ink">
                  <Clock size={16} />
                  {item.time}
                </span>
              )}
              <div className="min-w-0">
                {item.title && <p className="font-semibold text-ink">{item.title}</p>}
                {item.description && (
                  <p className="text-body text-muted">{item.description}</p>
                )}
              </div>
            </li>
          ))}
        </ol>
      );

    case 'contacts':
      return (
        <ul className="space-y-2">
          {value.map((contact, index) => {
            const href = contactHref(contact.value);
            const Icon = /@/.test(contact.value || '') ? Mail : Phone;
            return (
              <li key={index} className="flex min-h-[44px] items-center gap-2 text-body">
                <Icon size={18} className="shrink-0 text-gold" />
                {contact.label && <span className="font-semibold text-ink">{contact.label} :</span>}
                {href ? (
                  <a href={href} className="inline-flex min-h-[44px] items-center text-gold underline">
                    {contact.value}
                  </a>
                ) : (
                  <span className="text-muted">{contact.value}</span>
                )}
              </li>
            );
          })}
        </ul>
      );

    case 'links':
      return (
        <ul className="space-y-2">
          {value.map((link, index) => (
            <li key={index}>
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 text-body text-gold underline"
              >
                <ExternalLink size={18} />
                {link.label || link.url}
              </a>
            </li>
          ))}
        </ul>
      );

    case 'speakers':
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          {value.map((speaker, index) => (
            <GlassCard key={index} className="flex items-start gap-4 p-4">
              {speaker.photo?.url && (
                <img
                  src={speaker.photo.url}
                  alt={speaker.name}
                  className="h-16 w-16 shrink-0 rounded-pill object-cover"
                />
              )}
              <div className="min-w-0">
                {speaker.name && <p className="font-semibold text-ink">{speaker.name}</p>}
                {speaker.bio && <p className="text-body text-muted">{speaker.bio}</p>}
              </div>
            </GlassCard>
          ))}
        </div>
      );

    case 'sections':
      return (
        <div className="space-y-5">
          {value.map((section, index) => (
            <div key={index}>
              {section.title && (
                <h3 className="font-heading text-xl font-bold text-ink">{section.title}</h3>
              )}
              {section.content && (
                <p className="whitespace-pre-line text-body text-muted">{section.content}</p>
              )}
            </div>
          ))}
        </div>
      );

    default:
      return <ScalarValue field={field} value={value} locale={locale} />;
  }
}

export default function DetailsRenderer({ fields = [], details = {} }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const visible = fields.filter((field) => isFilled(details[field.key]));
  if (!visible.length) return null;

  const scalar = visible.filter((f) => !WIDE_TYPES.has(f.type));
  const wide = visible.filter((f) => WIDE_TYPES.has(f.type));

  return (
    <section className="mb-12">
      <h2 className="mb-6 text-center font-heading text-2xl font-bold text-ink sm:text-3xl">
        {t('publicPage.detailsTitle')}
      </h2>

      {scalar.length > 0 && (
        <dl className="mb-6 grid gap-4 sm:grid-cols-2">
          {scalar.map((field) => (
            <GlassCard as="div" key={field.key} className="p-5">
              <dt className="font-ui text-label font-semibold uppercase tracking-label text-muted">
                {field.label}
              </dt>
              <dd className="mt-2 text-body text-ink">
                <ScalarValue field={field} value={details[field.key]} locale={locale} />
              </dd>
            </GlassCard>
          ))}
        </dl>
      )}

      <div className="space-y-6">
        {wide.map((field) => (
          <div key={field.key}>
            <h3 className="mb-3 font-heading text-xl font-bold text-ink">{field.label}</h3>
            <FieldValue field={field} value={details[field.key]} locale={locale} />
          </div>
        ))}
      </div>
    </section>
  );
}

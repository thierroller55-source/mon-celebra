import { useState } from 'react';
import { Loader2, MessageSquareHeart, ImagePlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { publicService } from '../../services/public.service.js';
import { getErrorMessage } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useLocale } from '../../context/LocaleContext.jsx';
import GlassCard from '../design-system/GlassCard.jsx';

const initialForm = { authorName: '', message: '' };

const DATE_LOCALES = { fr: 'fr-FR', en: 'en-US', wo: 'fr-FR' };

function formatDate(value, locale) {
  if (!value) return '';
  return new Date(value).toLocaleDateString(DATE_LOCALES[locale] || 'fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function GuestbookSection({ slug, messages = [] }) {
  const toast = useToast();
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [form, setForm] = useState(initialForm);
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.authorName.trim() || !form.message.trim()) {
      toast.error(t('guestbook.validation'));
      return;
    }
    setSubmitting(true);
    try {
      const created = await publicService.guestbook(slug, {
        authorName: form.authorName.trim(),
        message: form.message.trim(),
        file,
      });
      setSent(true);
      toast.success(
        created?.status === 'pending'
          ? t('guestbook.sentPending')
          : t('guestbook.sentPublished'),
      );
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mb-12" id="livre-dor">
      <h2 className="mb-6 text-center font-heading text-2xl font-bold text-ink sm:text-3xl">
        {t('guestbook.title')}
      </h2>

      {messages.length > 0 ? (
        <ul className="mb-6 space-y-4">
          {messages.map((msg) => (
            <GlassCard as="li" key={msg._id} className="p-5">
              <div className="flex items-start gap-4">
                {msg.photo?.url && (
                  <img
                    src={msg.photo.url}
                    alt=""
                    className="h-16 w-16 shrink-0 rounded-card object-cover"
                  />
                )}
                <div className="min-w-0">
                  <p className="text-body font-semibold text-ink">{msg.authorName}</p>
                  <p className="font-ui text-label text-muted">
                    {formatDate(msg.createdAt, locale)}
                  </p>
                  <p className="mt-2 whitespace-pre-line text-body text-muted">
                    {msg.message}
                  </p>
                </div>
              </div>
            </GlassCard>
          ))}
        </ul>
      ) : (
        <p className="mb-6 text-center text-body text-muted">
          {t('guestbook.emptyFirst')}
        </p>
      )}

      {sent ? (
        <GlassCard className="border-success/40 bg-success/10 px-5 py-4 text-center">
          <p className="text-body font-semibold text-success">{t('guestbook.sentDone')}</p>
        </GlassCard>
      ) : (
        <GlassCard as="form" className="space-y-4 p-6 sm:p-8" onSubmit={handleSubmit} noValidate>
          <p className="flex items-center gap-2 text-body font-semibold text-ink">
            <MessageSquareHeart size={22} className="text-gold" />
            {t('guestbook.leave')}
          </p>
          <div>
            <label htmlFor="gb-name" className="label">{t('guestbook.name')}</label>
            <input
              id="gb-name"
              name="authorName"
              className="input"
              value={form.authorName}
              onChange={handleChange}
              required
            />
          </div>
          <div>
            <label htmlFor="gb-message" className="label">{t('guestbook.message')}</label>
            <textarea
              id="gb-message"
              name="message"
              className="input min-h-[96px]"
              value={form.message}
              onChange={handleChange}
              required
            />
          </div>
          <div>
            <label htmlFor="gb-photo" className="label inline-flex items-center gap-2">
              <ImagePlus size={18} /> {t('guestbook.photoOptional')}
            </label>
            <input
              id="gb-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="input"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </div>
          <button
            type="submit"
            className="btn-primary w-full"
            disabled={submitting}
          >
            {submitting && <Loader2 className="animate-spin" size={18} />}
            {submitting ? t('guestbook.sending') : t('guestbook.publish')}
          </button>
        </GlassCard>
      )}
    </section>
  );
}

import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export default function NotFound() {
  const { t } = useTranslation();

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 px-4 py-24 text-center">
      <p className="font-heading text-5xl font-bold text-ink">404</p>
      <h1 className="font-display text-4xl font-bold text-ink">{t('common.notFoundTitle')}</h1>
      <p className="text-base text-muted">{t('common.notFoundText')}</p>
      <Link to="/" className="btn-primary">
        {t('common.backHome')}
      </Link>
    </div>
  );
}

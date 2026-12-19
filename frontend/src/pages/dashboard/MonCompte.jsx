import PasswordField from '../../components/auth/PasswordField.jsx';
import { useEffect, useRef, useState } from 'react';
import { Crown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth.js';
import { useLocale } from '../../context/LocaleContext.jsx';
import { userService } from '../../services/user.service.js';
import { getErrorMessage } from '../../services/api.js';
import { authService } from '../../services/auth.service.js';
import { LANGUAGE_NAMES } from '../../i18n/config.js';

const EMPTY_PASSWORD = { currentPassword: '', newPassword: '', confirmPassword: '' };
const RESEND_COOLDOWN = 60;

export default function MonCompte() {
  const { user, setUser } = useAuth();
  const { t } = useTranslation();
  const { locale, setLocale, locales } = useLocale();

  const [form, setForm] = useState({ firstName: '', lastName: '', phone: '', email: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const cooldownRef = useRef(null);

  const isPro =
    user?.plan === 'pro' &&
    (!user.proUntil || new Date(user.proUntil).getTime() > Date.now());

  const [passwords, setPasswords] = useState(EMPTY_PASSWORD);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  useEffect(() => {
    if (user) {
      setForm({
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        phone: user.phone || '',
        email: user.pendingEmail || user.email || '',
      });
    }
  }, [user]);

  useEffect(() => () => clearInterval(cooldownRef.current), []);

  const startCooldown = (seconds = RESEND_COOLDOWN) => {
    setCooldown(seconds);
    clearInterval(cooldownRef.current);
    cooldownRef.current = setInterval(() => {
      setCooldown((c) => {
        if (c <= 1) {
          clearInterval(cooldownRef.current);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
  };

  const handleChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    setError('');
    setSuccess('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const { user: updated, emailChangeRequested, emailSent } = await userService.updateMe({
        firstName: form.firstName,
        lastName: form.lastName,
        phone: form.phone,
        language: locale,
        email: form.email,
      });
      setUser(updated);
      if (emailChangeRequested && emailSent === false) {
        setError(t('account.emailChangeFailed', { email: form.email }));
      } else {
        setSuccess(
          emailChangeRequested
            ? t('account.emailChangeRequested', { email: form.email })
            : t('account.saved'),
        );
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = (e) => {
    setPasswords((p) => ({ ...p, [e.target.name]: e.target.value }));
    setPasswordError('');
    setPasswordSuccess('');
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (passwords.newPassword !== passwords.confirmPassword) {
      setPasswordError(t('account.passwordMismatch'));
      return;
    }

    setSavingPassword(true);
    try {
      await userService.changePassword({
        currentPassword: passwords.currentPassword || undefined,
        newPassword: passwords.newPassword,
      });
      setPasswords(EMPTY_PASSWORD);
      setPasswordSuccess(t('account.passwordChanged'));
    } catch (err) {
      setPasswordError(getErrorMessage(err));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleResendVerification = async () => {
    if (user?.emailVerified || sending || cooldown > 0) return;
    setSending(true);
    setError('');
    setSuccess('');
    try {
      await authService.resendVerification();
      setSuccess(t('account.verificationSent'));
      startCooldown();
    } catch (err) {
      // Le serveur renvoie 502 si le fournisseur a refuse l'envoi : on
      // n'affiche jamais de faux succes.
      setError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8">
      <h1 className="mb-6 font-display text-4xl font-bold text-ink">{t('account.title')}</h1>

      <div className="mb-6 rounded-card border border-line bg-surface/85 p-4 shadow-card backdrop-blur-glass sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Crown
            size={20}
            className={isPro ? 'text-gold' : 'text-muted'}
          />
          <h2 className="text-xl font-semibold text-ink">{t('account.planTitle')}</h2>
          <span
            className={`rounded-full border border-line px-2.5 py-1 text-label font-semibold ${
              isPro
                ? 'bg-gold/10 text-gold'
                : 'bg-surface-solid/70 text-muted'
            }`}
          >
            {isPro ? t('account.planPremium') : t('account.planFree')}
          </span>
        </div>
        <p className="mt-3 text-base text-muted">
          {isPro ? t('account.planPremiumHint') : t('account.planFreeHint')}
        </p>
        {isPro ? (
          <p className="mt-2 text-sm text-muted">
            {user.proUntil
              ? t('account.planUntil', {
                  date: new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(
                    new Date(user.proUntil),
                  ),
                })
              : t('account.planLifetime')}
          </p>
        ) : (
          <p className="mt-2 text-sm text-muted">{t('account.planUpgradeHint')}</p>
        )}
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-card border border-danger/30 bg-danger/10 px-4 py-3 text-base text-danger">
          {error}
        </p>
      )}
      {success && (
        <div className="mb-4 rounded-card border border-success/30 bg-success/10 px-4 py-3 text-base text-success">
          <p>{success}</p>
          <p className="mt-1 text-sm opacity-90">{t('account.checkSpam')}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 rounded-card border border-line bg-surface/85 p-4 shadow-card backdrop-blur-glass sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="firstName" className="label">
              {t('account.firstName')}
            </label>
            <input
              id="firstName"
              name="firstName"
              type="text"
              className="input"
              value={form.firstName}
              onChange={handleChange}
            />
          </div>
          <div>
            <label htmlFor="lastName" className="label">
              {t('account.lastName')}
            </label>
            <input
              id="lastName"
              name="lastName"
              type="text"
              className="input"
              value={form.lastName}
              onChange={handleChange}
            />
          </div>
        </div>

        <div>
          <label htmlFor="email" className="label">
            {t('account.email')}
          </label>
          <input
            id="email"
            name="email"
            type="email"
            className="input"
            value={form.email}
            onChange={handleChange}
          />
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
            <p className="text-sm text-muted">
              {user?.emailVerified ? t('account.emailVerified') : t('account.emailNotVerified')}
            </p>
            {!user?.emailVerified && (
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={sending || cooldown > 0}
                className="btn-outline self-start text-xs"
              >
                {sending
                  ? t('account.sending')
                  : cooldown > 0
                    ? t('account.resendIn', { seconds: cooldown })
                    : t('account.resendVerification')}
              </button>
            )}
          </div>
          {user?.pendingEmail && (
            <p className="mt-2 text-sm text-gold">
              {t('account.emailPending', { email: user.pendingEmail })}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="phone" className="label">
            {t('account.phone')}
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            className="input"
            value={form.phone}
            onChange={handleChange}
          />
        </div>

        <div>
          <label htmlFor="language" className="label">
            {t('account.language')}
          </label>
          <select
            id="language"
            className="input"
            value={locale}
            onChange={(e) => setLocale(e.target.value)}
          >
            {locales.map((code) => (
              <option key={code} value={code} lang={code}>
                {LANGUAGE_NAMES[code]}
              </option>
            ))}
          </select>
          <p className="mt-1 text-sm text-muted">{t('account.languageHint')}</p>
        </div>

        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? t('editor.submitting') : t('common.save')}
        </button>
      </form>

      <form onSubmit={handlePasswordSubmit} className="mt-6 space-y-4 rounded-card border border-line bg-surface/85 p-4 shadow-card backdrop-blur-glass sm:p-6">
        <h2 className="text-xl font-semibold text-ink">{t('account.passwordTitle')}</h2>

        {passwordError && (
          <p role="alert" className="rounded-card border border-danger/30 bg-danger/10 px-4 py-3 text-base text-danger">
            {passwordError}
          </p>
        )}
        {passwordSuccess && (
          <p role="alert" className="rounded-card border border-success/30 bg-success/10 px-4 py-3 text-base text-success">
            {passwordSuccess}
          </p>
        )}

        {user?.isGuest ? (
          <p className="text-base text-muted">{t('account.setPasswordHint')}</p>
        ) : (
          <PasswordField
            id="currentPassword"
            name="currentPassword"
            label={t('account.currentPassword')}
            autoComplete="current-password"
            value={passwords.currentPassword}
            onChange={handlePasswordChange}
          />
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <PasswordField
            id="newPassword"
            name="newPassword"
            label={t('account.newPassword')}
            autoComplete="new-password"
            value={passwords.newPassword}
            onChange={handlePasswordChange}
          />
          <PasswordField
            id="confirmPassword"
            name="confirmPassword"
            label={t('account.confirmPassword')}
            autoComplete="new-password"
            value={passwords.confirmPassword}
            onChange={handlePasswordChange}
          />
        </div>

        <button type="submit" className="btn-outline" disabled={savingPassword}>
          {savingPassword ? t('editor.submitting') : t('account.changePassword')}
        </button>
      </form>
    </div>
  );
}

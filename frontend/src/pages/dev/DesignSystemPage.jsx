import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CalendarDays, CheckCircle2, Inbox, Sparkles } from 'lucide-react';
import ThemeToggle from '../../components/ThemeToggle.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import {
  Badge,
  Button,
  EmptyState,
  Field,
  GlassCard,
  Menu,
  Modal,
  Skeleton,
  Switch,
  Table,
  Tabs,
} from '../../components/design-system/index.js';

function Section({ title, children, className = '' }) {
  return (
    <section className={`space-y-4 ${className}`}>
      <h2 className="text-2xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignSystemPage() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const toast = useToast();
  const [tab, setTab] = useState('default');
  const [notifications, setNotifications] = useState(true);
  const [choice, setChoice] = useState('mariage');
  const [modalOpen, setModalOpen] = useState(false);

  const tabs = [
    { id: 'default', label: t('dev.default') },
    { id: 'focus', label: t('dev.focus') },
    { id: 'disabled', label: t('dev.disabled') },
  ];

  const columns = [
    { key: 'name', header: t('dev.name') },
    { key: 'date', header: t('dev.date') },
    { key: 'status', header: t('dev.status'), render: (row) => <Badge tone={row.tone}>{row.status}</Badge> },
  ];

  const rows = [
    { id: 1, name: 'Mariage Awa & Ibrahima', date: '12/06/2026', status: t('dev.success'), tone: 'success' },
    { id: 2, name: 'Baptême Fatou', date: '03/08/2026', status: t('dev.info'), tone: 'gold' },
    { id: 3, name: 'Anniversaire Ousmane', date: '21/11/2026', status: t('dev.default'), tone: 'neutral' },
  ];

  const swatches = [
    { token: '--bg', className: 'bg-background border-line' },
    { token: '--surface', className: 'bg-glass border-line' },
    { token: '--gold', className: 'bg-gold border-gold' },
    { token: '--gold-grad', className: 'bg-gold-grad border-gold' },
    { token: '--text', className: 'bg-ink border-line' },
    { token: '--text-muted', className: 'bg-muted border-line' },
    { token: '--danger', className: 'bg-danger border-danger' },
    { token: '--success', className: 'bg-success border-success' },
  ];

  return (
    <main className="min-h-dvh bg-background px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-10">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="label flex items-center gap-2 text-gold">
              <Sparkles size={18} aria-hidden="true" />
              {t('dev.designSystem')}
            </p>
            <h1 className="text-4xl font-bold sm:text-5xl">{t('dev.previewTitle')}</h1>
            <p className="max-w-2xl text-muted">{t('dev.previewText')}</p>
            <p className="numeric font-ui text-label text-muted">{theme}</p>
          </div>
          <ThemeToggle />
        </header>

        <Section title={t('dev.tokens')}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            {swatches.map((swatch) => (
              <GlassCard key={swatch.token} className="space-y-2 p-3">
                <span className={`block min-h-[48px] rounded-2xl border ${swatch.className}`} aria-hidden="true" />
                <span className="numeric block font-ui text-label text-muted">{swatch.token}</span>
              </GlassCard>
            ))}
          </div>
        </Section>

        <Section title={t('dev.typography')}>
          <GlassCard className="space-y-4 p-6">
            <h1 className="text-4xl font-bold sm:text-5xl">Célébrer chaque moment</h1>
            <h2 className="text-3xl font-bold">Événements à venir</h2>
            <h3 className="text-2xl font-bold">Détails de la page</h3>
            <p>Ñépp jamono war nañu koo ñaxtu. É ë ñ ŋ ó — 18px minimum, 19px sur grand écran.</p>
            <p className="numeric font-ui text-label text-muted">12/06/2026 · 14:30 · 1 250 invités</p>
          </GlassCard>
        </Section>

        <Section title={t('dev.buttons')}>
          <GlassCard className="flex flex-wrap items-center gap-3 p-6">
            <Button>{t('dev.default')}</Button>
            <Button variant="outline">{t('dev.hover')}</Button>
            <Button variant="quiet" className="ring-2 ring-focus">{t('dev.focus')}</Button>
            <Button variant="danger">{t('dev.error')}</Button>
            <Button disabled>{t('dev.disabled')}</Button>
            <Button loading>{t('dev.loading')}</Button>
            <Button icon={CalendarDays} iconPosition="right">{t('dev.date')}</Button>
          </GlassCard>
        </Section>

        <Section title={t('dev.fields')}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <GlassCard className="space-y-4 p-6">
              <Field label={t('dev.name')} placeholder="Awa Diop" />
              <Field as="select" label={t('dev.eventType')} defaultValue="mariage">
                <option value="mariage">Mariage</option>
                <option value="bapteme">Baptême</option>
                <option value="anniversaire">Anniversaire</option>
              </Field>
            </GlassCard>
            <GlassCard className="space-y-4 p-6">
              <Field as="textarea" label={t('dev.notes')} rows={3} placeholder="Écrire une note..." />
              <Field label={t('dev.name')} error={t('dev.error')} defaultValue="Erreur" />
            </GlassCard>
            <GlassCard className="space-y-4 p-6">
              <Switch checked={notifications} onChange={setNotifications} label={t('dev.notifications')} description={t('dev.notificationsText')} />
              <Tabs tabs={tabs} value={tab} onChange={setTab} ariaLabel={t('dev.choice')} />
              <Menu
                label={t('dev.choice')}
                trigger={<span>{choice}</span>}
                buttonClassName="inline-flex min-h-[44px] items-center rounded-pill border border-line bg-glass px-5 font-ui text-label font-semibold"
                items={[
                  { id: 'mariage', label: 'Mariage', selected: choice === 'mariage', onSelect: () => setChoice('mariage') },
                  { id: 'bapteme', label: 'Baptême', selected: choice === 'bapteme', onSelect: () => setChoice('bapteme') },
                ]}
              />
            </GlassCard>
          </div>
        </Section>

        <Section title={t('dev.cards')}>
          <div className="grid gap-4 sm:grid-cols-3">
            <GlassCard className="space-y-3 p-6">
              <h3 className="text-2xl font-bold">Mariage Awa & Ibrahima</h3>
              <p className="text-muted">12/06/2026 · Dakar</p>
              <Badge tone="success">{t('dev.success')}</Badge>
            </GlassCard>
            <GlassCard tone="solid" className="space-y-3 p-6">
              <h3 className="text-2xl font-bold">Anniversaire</h3>
              <p className="text-muted">21/11/2026</p>
              <Badge tone="neutral">{t('dev.default')}</Badge>
            </GlassCard>
            <GlassCard tone="quiet" className="space-y-3 p-6">
              <h3 className="text-2xl font-bold">Baptême</h3>
              <p className="text-muted">03/08/2026</p>
              <Badge tone="gold">{t('dev.info')}</Badge>
            </GlassCard>
          </div>
        </Section>

        <Section title={t('dev.badges')}>
          <GlassCard className="flex flex-wrap gap-3 p-6">
            <Badge>Gratuit</Badge>
            <Badge>Premium</Badge>
            <Badge>Brouillon</Badge>
            <Badge>Publié</Badge>
            <Badge>Privé</Badge>
          </GlassCard>
        </Section>

        <Section title={t('dev.feedback')}>
          <GlassCard className="flex flex-wrap items-center gap-3 p-6">
            <Button variant="outline" onClick={() => toast.success(t('dev.success'))}>
              <CheckCircle2 size={20} aria-hidden="true" />
              {t('dev.success')}
            </Button>
            <Button variant="outline" onClick={() => toast.error(t('dev.error'))}>
              <AlertCircle size={20} aria-hidden="true" />
              {t('dev.error')}
            </Button>
            <Button variant="outline" onClick={() => toast.info(t('dev.info'))}>{t('dev.showToast')}</Button>
            <Button onClick={() => setModalOpen(true)}>{t('dev.openModal')}</Button>
          </GlassCard>
        </Section>

        <Section title={t('dev.table')}>
          <Table columns={columns} rows={rows} caption={t('dev.table')} empty={t('dev.empty')} />
        </Section>

        <div className="grid gap-6 lg:grid-cols-2">
          <Section title={t('dev.empty')}>
            <EmptyState
              icon={Inbox}
              title={t('dev.empty')}
              description={t('dev.previewText')}
              action={<Button variant="outline">{t('dev.default')}</Button>}
            />
          </Section>
          <Section title={t('dev.skeleton')}>
            <GlassCard className="p-6">
              <Skeleton lines={4} />
            </GlassCard>
          </Section>
        </div>

        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={t('dev.modalTitle')}
          closeLabel={t('common.close')}
          footer={<Button onClick={() => setModalOpen(false)}>{t('common.close')}</Button>}
        >
          <p className="text-muted">{t('dev.modalText')}</p>
        </Modal>
      </div>
    </main>
  );
}

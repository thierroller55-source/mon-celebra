import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  CalendarDays,
  Images,
  CheckCircle2,
  ClipboardCheck,
  MessageSquare,
  Flag,
  Trash2,
  Loader2,
} from 'lucide-react';
import { adminService } from '../../services/admin.service.js';
import { getErrorMessage } from '../../services/api.js';
import { useLocalePath } from '../../context/LocaleContext.jsx';

const CARDS = [
  { key: 'users', label: 'Utilisateurs', icon: Users, to: '/admin/utilisateurs' },
  { key: 'events', label: 'Evenements', icon: CalendarDays, to: '/admin/evenements' },
  { key: 'albums', label: 'Albums photo', icon: Images, to: '/admin/albums' },
  { key: 'publishedEvents', label: 'Publies', icon: CheckCircle2, to: '/admin/evenements?status=published' },
  { key: 'trashedEvents', label: 'Corbeille', icon: Trash2, to: '/admin/evenements?trashed=true' },
  { key: 'rsvps', label: 'Confirmations RSVP', icon: ClipboardCheck, to: '/admin/evenements' },
  { key: 'pendingMessages', label: 'Messages en attente', icon: MessageSquare, to: '/admin/evenements' },
  { key: 'openReports', label: 'Signalements ouverts', icon: Flag, to: '/admin/signalements' },
];

export default function AdminHome() {
  const lp = useLocalePath();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    adminService
      .stats()
      .then((data) => active && setStats(data))
      .catch((err) => active && setError(getErrorMessage(err)));
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <p role="alert" className="rounded-card border border-danger/30 bg-danger/10 px-4 py-3 text-base text-danger">
        {error}
      </p>
    );
  }

  if (!stats) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-muted">
        <Loader2 className="animate-spin" size={20} />
        Chargement...
      </div>
    );
  }

  const maxCount = Math.max(1, ...stats.eventsByCategory.map((c) => c.count));

  return (
    <div className="mx-auto w-full max-w-5xl">
      <h1 className="mb-1 font-display text-4xl font-bold text-ink">Vue d&apos;ensemble</h1>
      <p className="mb-6 text-base text-muted">
        Statistiques globales de la plateforme.
      </p>

      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {CARDS.map(({ key, label, icon: Icon, to }) => {
          const content = (
            <div className="flex items-center gap-3 rounded-card border border-line bg-surface/85 p-4 shadow-card backdrop-blur-glass transition-colors hover:border-gold/40">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold/10 text-gold">
                <Icon size={18} />
              </span>
              <div>
                <p className="text-2xl font-bold text-ink">{stats[key] ?? 0}</p>
                <p className="text-base text-muted">{label}</p>
              </div>
            </div>
          );
          return to ? (
            <Link key={key} to={lp(to)}>
              {content}
            </Link>
          ) : (
            <div key={key}>{content}</div>
          );
        })}
      </div>

      <section className="rounded-card border border-line bg-surface/85 p-6 shadow-card backdrop-blur-glass">
        <h2 className="mb-4 text-xl font-semibold text-ink">Evenements par categorie</h2>
        {stats.eventsByCategory.length === 0 ? (
          <p className="text-base text-muted">Aucun evenement.</p>
        ) : (
          <ul className="space-y-3">
            {stats.eventsByCategory.map((row) => (
              <li key={row.category} className="flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:gap-3">
                <span className="w-full min-w-0 break-words capitalize text-muted sm:w-32 sm:shrink-0">
                  {row.category}
                </span>
                <span className="h-2.5 w-full flex-1 overflow-hidden rounded-full bg-paper/70">
                  <span
                    className="block h-full rounded-full bg-gold"
                    style={{ width: `${(row.count / maxCount) * 100}%` }}
                  />
                </span>
                <span className="font-medium text-ink sm:w-8 sm:text-right">{row.count}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

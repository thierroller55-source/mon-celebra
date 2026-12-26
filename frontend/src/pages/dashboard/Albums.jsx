import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  ExternalLink,
  ImagePlus,
  Loader2,
  Plus,
  Share2,
  Trash2,
  Sparkles,
} from 'lucide-react';
import { useLocale, useLocalePath } from '../../context/LocaleContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { albumService, publicAlbumUrl } from '../../services/album.service.js';
import { eventService } from '../../services/event.service.js';
import { getErrorMessage } from '../../services/api.js';
import { formatDate } from '../../lib/date.js';
import { copyText } from '../../lib/clipboard.js';
import { buildContactMessage, buildWhatsAppUrl } from '../../lib/whatsapp.js';
import AlbumShareButtons from '../../components/album/AlbumShareButtons.jsx';

const DEFAULT_QUOTA = { plan: 'free', limit: 30, used: 0, remaining: 30 };

export default function Albums() {
  const toast = useToast();
  const { locale } = useLocale();
  const lp = useLocalePath();
  const [albums, setAlbums] = useState([]);
  const [quota, setQuota] = useState(DEFAULT_QUOTA);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [form, setForm] = useState({
    name: '',
    description: '',
    date: '',
    eventId: '',
    isProtected: false,
    accessCode: '',
  });

  const load = useCallback(async () => {
    try {
      const data = await albumService.list();
      setAlbums(data.albums || []);
      setQuota(data.quota || DEFAULT_QUOTA);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
    eventService
      .list()
      .then(setEvents)
      .catch(() => {});
  }, [load]);

  const quotaReached = quota.remaining <= 0;
  const progress = Math.min(100, Math.round((quota.used / Math.max(1, quota.limit)) * 100));
  const upgradeUrl = buildWhatsAppUrl(buildContactMessage());

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        date: form.date || null,
        eventId: form.eventId || null,
        isProtected: form.isProtected,
        accessCode: form.isProtected ? form.accessCode.trim() : undefined,
      };
      const album = await albumService.create(payload);
      setAlbums((list) => [album, ...list]);
      setShowForm(false);
      setForm({ name: '', description: '', date: '', eventId: '', isProtected: false, accessCode: '' });
      toast.success('Album créé ! Ajoutez maintenant vos photos.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (album) => {
    if (!window.confirm(`Supprimer l'album « ${album.name} » et toutes ses photos ?`)) return;
    setBusyId(album._id);
    try {
      await albumService.remove(album._id);
      setAlbums((list) => list.filter((a) => a._id !== album._id));
      toast.success('Album supprimé.');
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleCopy = async (album) => {
    const url = publicAlbumUrl(album.slug);
    const ok = await copyText(url);
    toast[ok ? 'success' : 'error'](ok ? 'Lien de l’album copié !' : 'Impossible de copier le lien.');
  };

  return (
    <div className="mx-auto w-full max-w-6xl min-w-0 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-bold text-ink sm:text-4xl">Mes albums photo</h1>
          <p className="mt-1 text-body text-muted">
            Créez, organisez et partagez vos souvenirs en quelques clics.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="btn-primary min-h-[44px] w-full justify-center sm:w-auto"
        >
          {showForm ? <ImagePlus size={17} /> : <Plus size={17} />}
          <span>{showForm ? 'Fermer le formulaire' : 'Créer un album'}</span>
        </button>
      </div>

      {/* Quota du compte, identique sur tous les albums */}
      <section className="rounded-card border border-line bg-surface/85 p-4 shadow-card backdrop-blur-glass sm:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-label uppercase tracking-wide text-gold">Votre espace photos</p>
            <p className="mt-1 text-body text-ink">
              <strong>{quota.used}</strong> photos utilisées sur <strong>{quota.limit}</strong> ({quota.remaining} restantes)
            </p>
            <p className="text-sm text-muted">
              Formule active : <span className="capitalize">{quota.plan === 'event_pass' ? 'Pass Événement' : quota.plan}</span>
              {' · '}Le quota s’applique à l’ensemble de vos albums.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link to={lp('/tarifs')} className="btn-outline min-h-[44px] px-3 text-sm">
              <Sparkles size={15} /> Voir les formules
            </Link>
            <a href={upgradeUrl} target="_blank" rel="noopener noreferrer" className="btn-outline min-h-[44px] px-3 text-sm">
              Passer Premium
            </a>
          </div>
        </div>
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-surface-solid">
          <div
            className={`h-full rounded-full transition-all ${quotaReached ? 'bg-danger' : 'bg-gold'}`}
            style={{ width: `${progress}%` }}
          />
        </div>
        {quotaReached && (
          <p className="mt-2 text-sm font-medium text-danger">
            Limite atteinte : les photos existantes sont conservées. Supprimez des photos ou passez à une formule supérieure pour continuer.
          </p>
        )}
      </section>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-card border border-line bg-surface/90 p-4 shadow-card backdrop-blur-glass sm:p-6"
        >
          <h2 className="mb-4 font-display text-xl font-semibold text-ink">Nouvel album</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-ink">Nom de l’album *</span>
              <input
                className="input w-full"
                required
                maxLength={140}
                placeholder="Ex. Mariage de Awa et Ibrahima"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-ink">Date de l’événement</span>
              <input
                type="date"
                className="input w-full"
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-sm font-medium text-ink">Description</span>
              <textarea
                className="input w-full"
                rows={3}
                maxLength={1000}
                placeholder="Quelques mots sur cet album..."
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-sm font-medium text-ink">Associer à un événement (optionnel)</span>
              <select
                className="input w-full"
                value={form.eventId}
                onChange={(e) => setForm((f) => ({ ...f, eventId: e.target.value }))}
              >
                <option value="">Aucun événement</option>
                {events.map((event) => (
                  <option key={event._id} value={event._id}>{event.title}</option>
                ))}
              </select>
            </label>
            <div className="sm:col-span-2">
              <label className="flex items-center gap-2 text-sm font-medium text-ink">
                <input
                  type="checkbox"
                  checked={form.isProtected}
                  onChange={(e) => setForm((f) => ({ ...f, isProtected: e.target.checked }))}
                />
                Protéger l’album par un code d’accès
              </label>
              {form.isProtected && (
                <input
                  className="input mt-2 w-full sm:max-w-xs"
                  required
                  minLength={4}
                  maxLength={40}
                  placeholder="Code (4 caractères minimum)"
                  value={form.accessCode}
                  onChange={(e) => setForm((f) => ({ ...f, accessCode: e.target.value }))}
                />
              )}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="submit" disabled={creating} className="btn-primary min-h-[44px] px-5">
              {creating ? <Loader2 className="animate-spin" size={16} /> : <Plus size={16} />}
              <span>Créer l’album</span>
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="btn-outline min-h-[44px] px-4"
            >
              Annuler
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted">
          <Loader2 className="animate-spin" size={20} /> Chargement des albums...
        </div>
      ) : albums.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-line bg-surface/60 px-4 py-14 text-center">
          <Camera size={36} className="text-gold" />
          <p className="font-heading text-lg font-semibold text-ink">Aucun album pour le moment</p>
          <p className="max-w-md text-body text-muted">
            Créez votre premier album photo pour regrouper les plus beaux moments et les partager avec vos proches.
          </p>
          <button type="button" onClick={() => setShowForm(true)} className="btn-primary min-h-[44px] px-5">
            <Plus size={16} /> Créer un album
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {albums.map((album) => {
            const busy = busyId === album._id;
            const cover = album.coverPhoto?.url || album.photos?.[0]?.url;
            return (
              <article
                key={album._id}
                className="flex min-w-0 flex-col overflow-hidden rounded-card border border-line bg-surface/85 shadow-card backdrop-blur-glass"
              >
                <Link to={`/dashboard/albums/${album._id}`} className="block aspect-[4/3] w-full overflow-hidden bg-surface-solid">
                  {cover ? (
                    <img
                      src={cover}
                      alt={album.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted">
                      <Camera size={32} />
                      <span className="text-sm">Aucune photo</span>
                    </div>
                  )}
                </Link>
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="min-w-0 break-words font-heading text-lg font-semibold text-ink">
                      {album.name}
                    </h2>
                    <span className="shrink-0 rounded-full bg-gold/15 px-2.5 py-1 text-xs font-medium text-gold">
                      {album.photoCount || album.photos?.length || 0} photos
                    </span>
                  </div>
                  <p className="mt-1 break-words text-sm text-muted">
                    {album.date ? formatDate(album.date, { locale }) : 'Date non précisée'}
                    {album.eventId?.title ? ` · ${album.eventId.title}` : ''}
                  </p>
                  {album.description && (
                    <p className="mt-2 line-clamp-2 break-words text-sm text-muted">{album.description}</p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {album.isProtected && (
                      <span className="rounded-full bg-surface-solid px-2 py-0.5 text-xs text-ink">🔒 Protégé</span>
                    )}
                    {!album.isActive && (
                      <span className="rounded-full bg-danger/10 px-2 py-0.5 text-xs text-danger">Désactivé</span>
                    )}
                  </div>
                  <div className="mt-auto flex flex-wrap gap-2 pt-4">
                    <Link
                      to={`/dashboard/albums/${album._id}`}
                      className="btn-primary min-h-[44px] flex-1 justify-center px-3 text-sm"
                    >
                      Gérer
                    </Link>
                    <a
                      href={`/album/${album.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-outline min-h-[44px] px-3 text-sm"
                      title="Voir la page publique"
                    >
                      <ExternalLink size={15} />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopy(album)}
                      className="btn-outline min-h-[44px] px-3 text-sm"
                      title="Copier le lien"
                    >
                      <Share2 size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(album)}
                      disabled={busy}
                      className="btn-outline min-h-[44px] px-3 text-sm text-danger"
                      title="Supprimer l'album"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <div className="mt-3 border-t border-line pt-3">
                    <AlbumShareButtons slug={album.slug} compact />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

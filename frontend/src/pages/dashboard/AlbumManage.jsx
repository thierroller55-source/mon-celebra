import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  GripVertical,
  ImagePlus,
  Loader2,
  Lock,
  QrCode,
  Save,
  Share2,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useLocale } from '../../context/LocaleContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { api, getErrorMessage } from '../../services/api.js';
import { albumService, publicAlbumUrl } from '../../services/album.service.js';
import { eventService } from '../../services/event.service.js';
import { formatDate } from '../../lib/date.js';
import { copyText } from '../../lib/clipboard.js';
import { ALBUM_SHARE_TEXT } from '../../lib/albumShare.js';
import AlbumShareButtons from '../../components/album/AlbumShareButtons.jsx';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
const ALLOWED_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif'];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

export default function AlbumManage() {
  const { id } = useParams();
  const toast = useToast();
  const { locale } = useLocale();
  const fileRef = useRef(null);
  const dragRef = useRef(null);

  const [album, setAlbum] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [busyPhotoId, setBusyPhotoId] = useState(null);
  const [preview, setPreview] = useState(null);
  const [posterBusy, setPosterBusy] = useState(false);
  const [posterPreview, setPosterPreview] = useState(null);
  const [posterLinkCopied, setPosterLinkCopied] = useState(false);
  const [form, setForm] = useState({
    name: '',
    description: '',
    date: '',
    eventId: '',
    isActive: true,
    isProtected: false,
    accessCode: '',
  });

  const applyAlbum = useCallback((data) => {
    setAlbum(data);
    setForm({
      name: data.name || '',
      description: data.description || '',
      date: data.date ? String(data.date).slice(0, 10) : '',
      eventId: data.eventId?._id || data.eventId || '',
      isActive: data.isActive !== false,
      isProtected: Boolean(data.isProtected),
      accessCode: '',
    });
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await albumService.get(id);
      applyAlbum(data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id, applyAlbum, toast]);

  useEffect(() => {
    load();
    eventService
      .list()
      .then(setEvents)
      .catch(() => {});
  }, [load]);

  const quota = album?.quota || { plan: 'free', limit: 30, used: 0, remaining: 30 };
  const photos = album?.photos || [];
  const quotaReached = quota.remaining <= 0;
  const progressPct = Math.min(100, Math.round((quota.used / Math.max(1, quota.limit)) * 100));

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        date: form.date || null,
        eventId: form.eventId || null,
        isActive: form.isActive,
        isProtected: form.isProtected,
      };
      if (form.accessCode.trim()) payload.accessCode = form.accessCode.trim();
      const updated = await albumService.update(id, payload);
      applyAlbum(updated);
      toast.success('Album mis à jour.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (!album?.slug) return undefined;
    let mounted = true;
    const url = publicAlbumUrl(album.slug);
    QRCode.toDataURL(url, { width: 320, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#1F2937', light: '#FFFFFF' } })
      .then((dataUrl) => {
        if (mounted) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (mounted) setQrDataUrl('');
      });
    return () => {
      mounted = false;
    };
  }, [album?.slug]);

  /**
   * Recupere l'affiche verticale 1080x1920 generee par le backend (couverture,
   * titre, QR code vers la page publique et logo Mon Celebra) puis :
   * - mobile/tablette : menu de partage natif avec le fichier image ;
   * - sinon : affiche l'image a l'ecran avec un bouton « Copier le lien ».
   */
  const sharePoster = async () => {
    if (!album || posterBusy) return;
    const url = publicAlbumUrl(album.slug);
    setPosterBusy(true);
    try {
      const res = await api.get(`/albums/${id}/poster`, {
        responseType: 'blob',
        params: { url },
      });
      const blob = res.data;
      const file =
        typeof File === 'function'
          ? new File([blob], `affiche-${album.slug}.jpg`, { type: 'image/jpeg' })
          : null;

      let shared = false;
      if (file && typeof navigator.share === 'function') {
        const title = `Album ${album.name} - Mon Celebra`;
        const candidates = [
          { files: [file], title, text: ALBUM_SHARE_TEXT, url },
          { files: [file], title, text: ALBUM_SHARE_TEXT },
          { files: [file] },
        ];
        for (const data of candidates) {
          const supported =
            typeof navigator.canShare === 'function' ? navigator.canShare(data) : true;
          if (!supported) continue;
          try {
            await navigator.share(data);
            shared = true;
            break;
          } catch (err) {
            if (err?.name === 'AbortError') {
              shared = true;
              break;
            }
          }
        }
      }

      if (!shared) {
        setPosterLinkCopied(false);
        setPosterPreview(URL.createObjectURL(blob));
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setPosterBusy(false);
    }
  };

  const closePosterPreview = () => {
    setPosterPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
    setPosterLinkCopied(false);
  };

  const copyPosterLink = async () => {
    if (!album) return;
    const ok = await copyText(publicAlbumUrl(album.slug));
    if (ok) {
      setPosterLinkCopied(true);
      setTimeout(() => setPosterLinkCopied(false), 2200);
    }
  };

  const handleFiles = async (event) => {
    const picked = Array.from(event.target.files || []);
    event.target.value = '';
    if (!picked.length) return;

    const invalid = picked.find((file) => {
      const name = String(file.name || '').toLowerCase();
      return !ALLOWED_MIME.has(file.type) && !ALLOWED_EXT.some((ext) => name.endsWith(ext));
    });
    if (invalid) {
      toast.error('Formats acceptés : JPG, PNG, HEIC et WebP.');
      return;
    }
    const tooBig = picked.find((file) => file.size > MAX_FILE_BYTES);
    if (tooBig) {
      toast.error('Chaque photo doit faire 10 Mo maximum.');
      return;
    }
    if (picked.length > quota.remaining) {
      toast.error(
        quotaReached
          ? 'Votre limite de photos est atteinte. Supprimez des photos ou passez à une formule supérieure.'
          : `Il ne vous reste que ${quota.remaining} photo(s) disponible(s) sur cet album.`,
      );
      return;
    }

    setUploading(true);
    setProgress(0);
    try {
      const result = await albumService.addPhotos(id, picked, setProgress);
      setAlbum((current) => ({
        ...current,
        ...result.album,
        quota: result.quota,
      }));
      toast.success(`${result.added} photo(s) ajoutée(s) !`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUploading(false);
      setProgress(0);
      load();
    }
  };

  const handleDeletePhoto = async (photoId) => {
    if (!window.confirm('Supprimer cette photo de l’album ?')) return;
    setBusyPhotoId(photoId);
    try {
      const result = await albumService.removePhoto(id, photoId);
      setAlbum((current) => ({ ...current, ...result.album, quota: result.quota }));
      toast.success('Photo supprimée.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyPhotoId(null);
    }
  };

  const handleSetCover = async (photoId) => {
    setBusyPhotoId(photoId);
    try {
      const updated = await albumService.update(id, { coverPhotoId: photoId });
      setAlbum((current) => ({ ...current, ...updated }));
      toast.success('Photo de couverture mise à jour. Elle apparaîtra dans l’aperçu du lien partagé.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyPhotoId(null);
    }
  };

  const persistOrder = async (nextPhotos) => {
    const ordered = { ...album, photos: nextPhotos };
    setAlbum(ordered);
    try {
      const updated = await albumService.reorderPhotos(id, nextPhotos.map((p) => p._id));
      setAlbum((current) => ({ ...current, ...updated }));
    } catch (err) {
      toast.error(getErrorMessage(err));
      load();
    }
  };

  const movePhoto = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= photos.length) return;
    const next = [...photos];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    next.forEach((p, i) => { p.order = i; });
    persistOrder(next);
  };

  const handleDrop = (targetIndex) => {
    const from = dragRef.current;
    dragRef.current = null;
    if (from === null || from === targetIndex) return;
    const next = [...photos];
    const [moved] = next.splice(from, 1);
    next.splice(targetIndex, 0, moved);
    next.forEach((p, i) => { p.order = i; });
    persistOrder(next);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-20 text-muted">
        <Loader2 className="animate-spin" size={22} /> Chargement de l’album...
      </div>
    );
  }

  if (!album) {
    return (
      <div className="mx-auto max-w-2xl rounded-card border border-line bg-surface/80 p-6 text-center">
        <p className="text-body text-ink">Album introuvable ou inaccessible.</p>
        <Link to="/dashboard/albums" className="btn-primary mt-4 min-h-[44px]">
          Retour aux albums
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl min-w-0 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Link to="/dashboard/albums" className="btn-outline min-h-[44px] min-w-[44px] shrink-0 justify-center px-2" title="Retour">
            <ArrowLeft size={18} />
          </Link>
          <div className="min-w-0">
            <h1 className="break-words font-display text-2xl font-bold text-ink sm:text-3xl">{album.name}</h1>
            <p className="text-sm text-muted">
              {album.date ? formatDate(album.date, { locale }) : 'Date non précisée'}
              {album.eventId?.title ? ` · ${album.eventId.title}` : ''}
              {' · '}{photos.length} photo(s)
            </p>
          </div>
        </div>
        <a
          href={`/album/${album.slug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-outline min-h-[44px] w-full justify-center sm:w-auto"
        >
          <ExternalLink size={16} /> Voir la page publique
        </a>
      </div>

      {/* Quota */}
      <section className="rounded-card border border-line bg-surface/85 p-4 shadow-card">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-label uppercase tracking-wide text-gold">Quota photos de cet album</p>
            <p className="mt-1 text-body text-ink">
              <strong>{quota.used}</strong> / {quota.limit} utilisées · <strong>{quota.remaining}</strong> restantes
            </p>
          </div>
          <Link to="/tarifs" className="btn-outline min-h-[44px] px-3 text-sm">
            Augmenter ma limite
          </Link>
        </div>
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-surface-solid">
          <div className={`h-full rounded-full ${quotaReached ? 'bg-danger' : 'bg-gold'}`} style={{ width: `${progressPct}%` }} />
        </div>
        {quotaReached && (
          <p className="mt-2 text-sm text-danger">
            Limite atteinte : aucune photo existante n’est supprimée, mais l’ajout est bloqué jusqu’à un upgrade ou une suppression.
          </p>
        )}
      </section>

      {/* Import multiple + progression */}
      <section className="rounded-card border border-line bg-surface/85 p-4 shadow-card sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-heading text-lg font-semibold text-ink">Ajouter des photos</h2>
            <p className="text-sm text-muted">JPG, PNG, HEIC ou WebP · 10 Mo max par photo · miniatures automatiques · données GPS supprimées</p>
          </div>
          <div>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif"
              multiple
              className="hidden"
              onChange={handleFiles}
              disabled={uploading || quotaReached}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading || quotaReached}
              className="btn-primary min-h-[44px] w-full justify-center sm:w-auto"
            >
              {uploading ? <Loader2 className="animate-spin" size={16} /> : <ImagePlus size={16} />}
              <span>{uploading ? 'Import en cours...' : 'Importer des photos'}</span>
            </button>
          </div>
        </div>
        {uploading && (
          <div className="mt-4">
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-solid">
              <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-1 text-sm text-muted">Traitement et envoi : {progress}%</p>
          </div>
        )}
      </section>

      {/* Galerie et réorganisation */}
      <section className="rounded-card border border-line bg-surface/85 p-4 shadow-card sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-lg font-semibold text-ink">Photos de l’album ({photos.length})</h2>
          <p className="text-sm text-muted">Glissez-déposez ou utilisez les flèches pour réorganiser · ⭐ = couverture</p>
        </div>
        {photos.length === 0 ? (
          <p className="py-10 text-center text-body text-muted">
            Aucune photo pour l’instant. Importez vos premières images ci-dessus.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {photos.map((photo, index) => {
              const isCover = String(album.coverPhoto?._id || '') === String(photo._id);
              const busy = busyPhotoId === photo._id;
              return (
                <div
                  key={photo._id}
                  draggable
                  onDragStart={() => { dragRef.current = index; }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDrop(index)}
                  className="group relative overflow-hidden rounded-xl border border-line bg-surface-solid"
                >
                  <button
                    type="button"
                    onClick={() => setPreview(photo)}
                    className="block aspect-square w-full overflow-hidden"
                    title="Agrandir"
                  >
                    <img src={photo.thumbUrl || photo.url} alt={photo.filename || `Photo ${index + 1}`} loading="lazy" className="h-full w-full object-cover" />
                  </button>
                  {isCover && (
                    <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-gold px-2 py-0.5 text-xs font-semibold text-ink">
                      <Star size={12} fill="currentColor" /> Couverture
                    </span>
                  )}
                  <div className="flex items-center justify-between gap-1 border-t border-line bg-surface/95 p-1.5">
                    <GripVertical size={15} className="shrink-0 text-muted" aria-hidden="true" />
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => movePhoto(index, -1)}
                        disabled={index === 0}
                        className="rounded-lg p-1.5 text-muted hover:bg-surface-solid hover:text-ink disabled:opacity-30"
                        title="Déplacer avant"
                      >
                        <ArrowLeft size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => movePhoto(index, 1)}
                        disabled={index === photos.length - 1}
                        className="rounded-lg p-1.5 text-muted hover:bg-surface-solid hover:text-ink disabled:opacity-30"
                        title="Déplacer après"
                      >
                        <ArrowRight size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetCover(photo._id)}
                        disabled={busy || isCover}
                        className="rounded-lg p-1.5 text-muted hover:bg-gold/15 hover:text-gold disabled:opacity-30"
                        title="Définir comme couverture"
                      >
                        <Star size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePhoto(photo._id)}
                        disabled={busy}
                        className="rounded-lg p-1.5 text-danger hover:bg-danger/10 disabled:opacity-30"
                        title="Supprimer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Parametres */}
        <form onSubmit={handleSave} className="rounded-card border border-line bg-surface/85 p-4 shadow-card sm:p-5">
          <h2 className="mb-4 font-heading text-lg font-semibold text-ink">Paramètres de l’album</h2>
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-ink">Nom</span>
              <input className="input w-full" required maxLength={140} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-ink">Description</span>
              <textarea className="input w-full" rows={3} maxLength={1000} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-ink">Date</span>
              <input type="date" className="input w-full" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-ink">Événement associé</span>
              <select className="input w-full" value={form.eventId} onChange={(e) => setForm((f) => ({ ...f, eventId: e.target.value }))}>
                <option value="">Aucun</option>
                {events.map((event) => <option key={event._id} value={event._id}>{event.title}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm font-medium text-ink">
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} />
              Album actif (accessible par le lien public)
            </label>
            <label className="flex items-center gap-2 text-sm font-medium text-ink">
              <input type="checkbox" checked={form.isProtected} onChange={(e) => setForm((f) => ({ ...f, isProtected: e.target.checked }))} />
              <Lock size={14} /> Protéger par un code d’accès
            </label>
            {form.isProtected && (
              <input
                className="input w-full"
                minLength={4}
                maxLength={40}
                placeholder="Nouveau code (laisser vide pour conserver l’actuel)"
                value={form.accessCode}
                onChange={(e) => setForm((f) => ({ ...f, accessCode: e.target.value }))}
              />
            )}
          </div>
          <button type="submit" disabled={saving} className="btn-primary mt-4 min-h-[44px] w-full justify-center sm:w-auto">
            {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
            <span>Enregistrer</span>
          </button>
        </form>

        {/* Partage */}
        <div className="rounded-card border border-line bg-surface/85 p-4 shadow-card sm:p-5">
          <h2 className="mb-2 font-heading text-lg font-semibold text-ink">Partager l’album</h2>
          <p className="text-body text-muted">
            Toute personne disposant du lien peut consulter la galerie sans créer de compte.
            {' '}{album.isProtected ? 'Un code d’accès est requis.' : ''}
          </p>
          <p className="mt-2 rounded-card border border-gold/25 bg-gold/10 px-3 py-2 text-sm text-ink">
            La photo de couverture (celle que vous choisissez avec l’icône ★, sinon la première photo)
            sera visible par toute personne qui reçoit le lien, notamment dans l’aperçu WhatsApp et
            sur les réseaux sociaux.
          </p>
          <div className="mt-4">
            <AlbumShareButtons slug={album.slug} />
          </div>
          <div className="mt-5 border-t border-line pt-4">
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
              <QrCode size={16} className="text-gold" /> QR code de l’album
            </p>
            {qrDataUrl ? (
              <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
                <img
                  src={qrDataUrl}
                  alt={`QR code de l’album ${album.name}`}
                  className="h-36 w-36 rounded-xl border border-line bg-white p-2"
                />
                <div className="space-y-2">
                  <p className="text-sm text-muted">
                    Partagez l’affiche verticale : photo de couverture, titre et QR code
                    qui ouvre directement l’album.
                  </p>
                  <button
                    type="button"
                    onClick={sharePoster}
                    disabled={posterBusy}
                    className="btn-outline min-h-[44px] px-3 text-sm"
                  >
                    {posterBusy ? <Loader2 className="animate-spin" size={16} /> : <Share2 size={16} />}
                    <span>{posterBusy ? 'Préparation...' : 'Partager l’affiche'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted">QR code indisponible sur cet appareil.</p>
            )}
          </div>
          {album.isProtected && (
            <p className="mt-3 text-sm text-muted">
              Le code d’accès n’est pas inclus dans le lien : transmettez-le séparément à vos invités.
            </p>
          )}
          <p className="mt-3 text-sm text-muted">
            {form.isActive ? 'Le lien est actif. Vous pouvez le désactiver dans les paramètres.' : 'Le lien est désactivé : les invités ne peuvent plus y accéder.'}
          </p>
        </div>
      </div>

      {/* Aperçu grand format */}
      {preview && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Aperçu de la photo"
          onClick={() => setPreview(null)}
        >
          <button
            type="button"
            onClick={() => setPreview(null)}
            className="absolute right-3 top-3 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white/15 text-white"
            aria-label="Fermer"
          >
            <X size={22} />
          </button>
          <img
            src={preview.url}
            alt={preview.filename || 'Photo'}
            className="max-h-[85dvh] max-w-full rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* Aperçu de l'affiche (partage de fichier non disponible) */}
      {posterPreview && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/90 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Aperçu de l’affiche"
          onClick={closePosterPreview}
        >
          <button
            type="button"
            onClick={closePosterPreview}
            className="absolute right-3 top-3 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white/15 text-white"
            aria-label="Fermer"
          >
            <X size={22} />
          </button>
          <img
            src={posterPreview}
            alt={`Affiche de l’album ${album.name}`}
            className="max-h-[70dvh] w-auto max-w-full rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <div className="flex flex-wrap items-center justify-center gap-2" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={copyPosterLink} className="btn-primary min-h-[44px] px-4 text-sm">
              {posterLinkCopied ? <Check size={16} /> : <Copy size={16} />}
              <span>{posterLinkCopied ? 'Lien copié !' : 'Copier le lien'}</span>
            </button>
            <a
              href={posterPreview}
              download={`affiche-${album.slug}.jpg`}
              className="btn-outline min-h-[44px] px-4 text-sm"
            >
              <Download size={16} />
              <span>Télécharger l’affiche</span>
            </a>
          </div>
          <p className="max-w-md text-center text-sm text-white/70">
            Le partage de fichier n’est pas disponible sur cet appareil : vous pouvez
            enregistrer l’affiche ou copier le lien de l’album.
          </p>
        </div>
      )}
    </div>
  );
}

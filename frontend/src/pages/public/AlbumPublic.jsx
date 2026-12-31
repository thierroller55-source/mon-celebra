import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Lock,
  Square,
  X,
} from 'lucide-react';
import { publicService } from '../../services/public.service.js';
import { albumPhotoDownloadUrl, albumService } from '../../services/album.service.js';
import { getErrorMessage } from '../../services/api.js';
import { formatDate } from '../../lib/date.js';
import { useLocale } from '../../context/LocaleContext.jsx';
import BrandLogo from '../../components/brand/BrandLogo.jsx';
import AlbumShareButtons from '../../components/album/AlbumShareButtons.jsx';
import { applyAlbumSeo, applyNoindex } from '../../lib/seo.js';
import { APP_NAME } from '../../lib/brand.js';
import {
  DOWNLOAD_BATCH_SIZE,
  chunkPhotos,
  fetchPhotoFile,
  isAppleTouchDevice,
  isMobileOrTabletDevice,
  photoFilename,
  saveBlobDirect,
  saveFileDirect,
  supportsFileSharing,
} from '../../lib/albumDownload.js';

export default function AlbumPublic() {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { locale } = useLocale();
  const code = searchParams.get('code') || '';

  const [album, setAlbum] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [needsCode, setNeedsCode] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [lightbox, setLightbox] = useState(null);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(null);
  const [downloadError, setDownloadError] = useState('');
  const [downloadNotice, setDownloadNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    setNeedsCode(false);
    try {
      const data = await publicService.getAlbum(slug, code);
      setAlbum(data);
      setSelectedIds(new Set());
      applyAlbumSeo(data);
    } catch (err) {
      if (err?.response?.data?.code === 'ACCESS_CODE_REQUIRED') {
        setNeedsCode(true);
        setError('Cet album est protégé par un code d’accès.');
      } else {
        setError(getErrorMessage(err));
      }
      setAlbum(null);
    } finally {
      setLoading(false);
    }
  }, [slug, code]);

  useEffect(() => {
    // Toutes les pages /album/:slug, y compris chargement, code et erreur.
    applyNoindex();
    load();
    return () => {
      document.title = APP_NAME;
    };
  }, [load]);

  const photos = album?.photos || [];
  const selectedCount = selectedIds.size;
  const allSelected = photos.length > 0 && selectedCount === photos.length;

  const togglePhoto = (photoId) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(photoId)) next.delete(photoId);
      else next.add(photoId);
      return next;
    });
  };

  const toggleAll = () => {
    setSelectedIds((current) => {
      if (photos.length > 0 && current.size === photos.length) return new Set();
      return new Set(photos.map((photo) => photo._id));
    });
  };

  const isApple = isAppleTouchDevice();
  const isTouch = isMobileOrTabletDevice();
  const canShareFiles = supportsFileSharing();

  const shareBatch = async (files) => {
    const nav = typeof navigator === 'undefined' ? null : navigator;
    if (nav?.canShare?.({ files })) {
      await nav.share({ files });
      return 'shared';
    }
    if (files.length <= 1) return 'unsupported';
    // iOS limite parfois le nombre de fichiers partageables d'un coup.
    const half = Math.ceil(files.length / 2);
    const left = await shareBatch(files.slice(0, half));
    const right = await shareBatch(files.slice(half));
    return left === 'shared' || right === 'shared' ? 'shared' : 'unsupported';
  };

  const downloadSelection = async (photoIds = null) => {
    if (!album) return;
    const ids = Array.isArray(photoIds) ? photoIds : photos.map((photo) => photo._id);
    if (!ids.length) return;
    setDownloading(true);
    setDownloadError('');
    setDownloadNotice('');
    setDownloadProgress({ done: 0, total: ids.length });

    // Ordinateur : on garde l'archive ZIP pour plusieurs photos.
    if (!isTouch) {
      try {
        const { blob, filename } = await albumService.downloadPublicZip(album.slug, ids, code);
        saveBlobDirect(blob, filename);
        setDownloadNotice(`Archive « ${filename} » téléchargée (${ids.length} photo${ids.length > 1 ? 's' : ''}).`);
      } catch (err) {
        setDownloadError(getErrorMessage(err));
      } finally {
        setDownloading(false);
        setDownloadProgress(null);
      }
      return;
    }

    // Téléphone / tablette : jamais de ZIP, photos JPG une par une, lots de 10.
    const ordered = photos.filter((photo) => ids.includes(photo._id));
    const total = ordered.length;
    let done = 0;
    let cancelled = false;
    const useShare = isApple && canShareFiles;

    try {
      for (const batch of chunkPhotos(ordered, DOWNLOAD_BATCH_SIZE)) {
        const files = [];
        for (let index = 0; index < batch.length; index += 1) {
          const photo = batch[index];
          const globalIndex = photos.findIndex((item) => item._id === photo._id);
          try {
            files.push(
              await fetchPhotoFile(albumPhotoDownloadUrl(album.slug, photo._id, code), globalIndex),
            );
          } catch (err) {
            setDownloadError(err.message);
          }
        }
        if (!files.length) break;

        if (useShare) {
          let shareResult = 'unsupported';
          try {
            shareResult = await shareBatch(files);
          } catch (err) {
            if (err?.name === 'AbortError') {
              cancelled = true;
              break;
            }
            shareResult = 'unsupported';
          }
          if (shareResult === 'unsupported') {
            // Partage indisponible (navigation depuis WhatsApp, restriction navigateur) :
            // on enregistre les fichiers directement a la place.
            for (const file of files) {
              await saveFileDirect(file, 250);
              done += 1;
              setDownloadProgress({ done, total });
            }
            continue;
          }
        } else {
          for (const file of files) {
            await saveFileDirect(file, 250);
            done += 1;
            setDownloadProgress({ done, total });
          }
          continue;
        }

        done += files.length;
        setDownloadProgress({ done, total });
      }

      const target = useShare ? 'Photos' : 'votre galerie';
      if (cancelled) {
        setDownloadNotice(`Partage interrompu : ${done}/${total} photo${total > 1 ? 's' : ''} enregistrée${done > 1 ? 's' : ''}.`);
      } else if (done === total) {
        setDownloadNotice(`${done}/${total} photo${total > 1 ? 's' : ''} enregistrée${done > 1 ? 's' : ''} dans ${target} !`);
      } else if (done > 0) {
        setDownloadNotice(`${done}/${total} photo${total > 1 ? 's' : ''} enregistrée${done > 1 ? 's' : ''} dans ${target}.`);
      }
    } catch (err) {
      setDownloadError(getErrorMessage(err));
    } finally {
      setDownloading(false);
      setDownloadProgress(null);
    }
  };

  const downloadSinglePhoto = async (photo, index) => {
    if (!(isApple && canShareFiles)) return;
    setDownloading(true);
    setDownloadError('');
    setDownloadNotice('');
    try {
      const file = await fetchPhotoFile(
        albumPhotoDownloadUrl(album.slug, photo._id, code),
        index,
      );
      const result = await shareBatch([file]);
      if (result === 'unsupported') {
        await saveFileDirect(file);
        setDownloadNotice('1/1 photo téléchargée dans votre galerie !');
      } else {
        setDownloadNotice('1/1 photo enregistrée dans Photos !');
      }
    } catch (err) {
      if (err?.name !== 'AbortError') setDownloadError(getErrorMessage(err));
    } finally {
      setDownloading(false);
    }
  };

  const navigatePhoto = useCallback(
    (delta) => {
      setLightbox((current) => {
        if (current === null || !photos.length) return current;
        return (current + delta + photos.length) % photos.length;
      });
    },
    [photos.length],
  );

  useEffect(() => {
    if (lightbox === null) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setLightbox(null);
      if (e.key === 'ArrowRight') navigatePhoto(1);
      if (e.key === 'ArrowLeft') navigatePhoto(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox, navigatePhoto]);

  const submitCode = (e) => {
    e.preventDefault();
    const value = codeInput.trim();
    if (!value) return;
    setSearchParams({ code: value });
  };

  if (loading) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center">
        <Loader2 className="animate-spin text-gold" size={32} />
        <p className="text-body text-muted">Chargement de l’album...</p>
      </div>
    );
  }

  if (needsCode) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-5 px-4 py-16">
        <Link to="/" aria-label={APP_NAME}>
          <BrandLogo className="h-16 w-auto max-w-full object-contain" sizes="220px" />
        </Link>
        <div className="w-full rounded-card border border-line bg-surface/90 p-6 text-center shadow-card backdrop-blur-glass">
          <Lock className="mx-auto text-gold" size={32} />
          <h1 className="mt-3 font-display text-2xl font-bold text-ink">Album protégé</h1>
          <p className="mt-2 text-body text-muted">{error}</p>
          <form onSubmit={submitCode} className="mt-5 flex flex-col gap-3">
            <input
              type="password"
              className="input w-full"
              autoComplete="off"
              placeholder="Code d’accès"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              required
            />
            <button type="submit" className="btn-primary min-h-[44px] w-full justify-center">
              Accéder à l’album
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (error || !album) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-5 px-4 py-16 text-center">
        <Link to="/" aria-label={APP_NAME}>
          <BrandLogo className="h-16 w-auto max-w-full object-contain" sizes="220px" />
        </Link>
        <div className="w-full rounded-card border border-line bg-surface/90 p-6 shadow-card">
          <p className="font-heading text-xl font-semibold text-ink">Album indisponible</p>
          <p className="mt-2 text-body text-muted">{error || 'Cet album n’existe pas ou a été désactivé.'}</p>
          <Link to="/" className="btn-primary mt-5 min-h-[44px] inline-flex justify-center">
            Découvrir Mon Celebra
          </Link>
        </div>
      </div>
    );
  }

  const cover = album.coverPhoto?.thumbUrl || album.coverPhoto?.url || photos[0]?.thumbUrl || photos[0]?.url;

  return (
    <div className="mx-auto w-full max-w-6xl min-w-0 px-3 pb-16 pt-4 sm:px-4 sm:pt-6">
      <header className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-center sm:justify-between">
        <Link to="/" className="inline-flex w-fit items-center" aria-label={APP_NAME}>
          <BrandLogo className="h-12 w-auto max-w-full object-contain sm:h-14" sizes="240px" priority />
        </Link>
        <div className="flex flex-wrap gap-2">
          <AlbumShareButtons slug={album.slug} accessCode={code} />
        </div>
      </header>

      <section className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-[240px_1fr] md:items-center">
        <div className="overflow-hidden rounded-card border border-line bg-surface-solid shadow-card">
          {cover ? (
            <img src={cover} alt={album.name} className="aspect-square w-full object-cover" />
          ) : (
            <div className="flex aspect-square items-center justify-center text-muted">📷</div>
          )}
        </div>
        <div className="min-w-0">
          <p className="text-label uppercase tracking-wider text-gold">Album photo · Mon Celebra</p>
          <h1 className="mt-1 break-words font-display text-3xl font-bold text-ink sm:text-4xl">
            {album.name}
          </h1>
          {album.description && (
            <p className="mt-2 max-w-2xl break-words text-body text-muted">{album.description}</p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted">
            {album.date && <span>📅 {formatDate(album.date, { locale })}</span>}
            <span>🖼️ {photos.length} photo{photos.length > 1 ? 's' : ''}</span>
            {album.event && (
              <Link to={`/e/${album.event.slug}`} className="text-gold underline underline-offset-2">
                🎉 {album.event.title}
              </Link>
            )}
            {album.isProtected && (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-solid px-2 py-0.5">
                <Lock size={12} /> Protégé
              </span>
            )}
          </div>
          {photos.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleAll}
                className="btn-outline min-h-[44px] px-4 text-sm"
              >
                {allSelected ? <CheckSquare size={16} /> : <Square size={16} />}
                <span>{allSelected ? 'Tout désélectionner' : 'Tout sélectionner'}</span>
              </button>
              <button
                type="button"
                onClick={() => downloadSelection()}
                disabled={downloading}
                className="btn-outline min-h-[44px] px-4 text-sm"
              >
                {downloading && selectedCount === 0 ? <Loader2 className="animate-spin" size={16} /> : <Download size={16} />}
                <span>
                  {isTouch
                    ? (isApple && canShareFiles ? 'Enregistrer toutes les photos' : 'Télécharger toutes les photos')
                    : 'Télécharger tout l’album (ZIP)'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => downloadSelection(Array.from(selectedIds))}
                disabled={downloading || selectedCount === 0}
                className="btn-primary min-h-[44px] px-4 text-sm disabled:opacity-50"
              >
                {downloading && selectedCount > 0 ? <Loader2 className="animate-spin" size={16} /> : <Download size={16} />}
                <span>
                  {isTouch && isApple && canShareFiles
                    ? `Enregistrer la sélection (${selectedCount})`
                    : `Télécharger la sélection (${selectedCount})`}
                </span>
              </button>
            </div>
          )}
          {isTouch && photos.length > 0 && (
            <p className="mt-3 text-sm text-muted" data-testid="download-help">
              {isApple && canShareFiles
                ? `Choisissez « Enregistrer les images » pour ajouter les photos à Photos (par lots de ${DOWNLOAD_BATCH_SIZE} maximum).`
                : `Les photos sont enregistrées une par une en JPG dans votre galerie, par lots de ${DOWNLOAD_BATCH_SIZE} maximum.`}
            </p>
          )}
          {downloadProgress && (
            <p className="mt-2 text-sm font-medium text-gold" role="status" data-testid="download-progress">
              {downloadProgress.done}/{downloadProgress.total}
            </p>
          )}
          {downloadNotice && (
            <p className="mt-2 text-sm font-medium text-success" role="status" data-testid="download-notice">
              {downloadNotice}
            </p>
          )}
          {downloadError && <p className="mt-2 text-sm text-danger">{downloadError}</p>}
        </div>
      </section>

      {photos.length === 0 ? (
        <p className="mt-12 text-center text-body text-muted">Cet album ne contient pas encore de photos.</p>
      ) : (
        <section className="mt-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading text-xl font-semibold text-ink">La galerie</h2>
            <p className="text-sm text-muted">
              {selectedCount > 0 ? `${selectedCount} photo(s) sélectionnée(s)` : 'Sélectionnez une ou plusieurs photos pour les télécharger.'}
            </p>
          </div>
          <div className="columns-1 gap-3 sm:columns-2 lg:columns-3 [&>*]:mb-3">
            {photos.map((photo, index) => {
              const selected = selectedIds.has(photo._id);
              return (
                <div
                  key={photo._id}
                  className={`group relative break-inside-avoid overflow-hidden rounded-card border bg-surface-solid shadow-card ${selected ? 'border-gold ring-2 ring-gold/40' : 'border-line'}`}
                >
                  <button
                    type="button"
                    onClick={() => setLightbox(index)}
                    className="block w-full"
                    aria-label={`Agrandir la photo ${index + 1}`}
                  >
                    <img
                      src={photo.thumbUrl || photo.url}
                      alt={photo.filename || `Photo ${index + 1}`}
                      loading="lazy"
                      className="h-auto w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePhoto(photo._id)}
                    className={`absolute left-2 top-2 inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full backdrop-blur-sm transition ${selected ? 'bg-gold text-ink' : 'bg-black/55 text-white hover:bg-gold hover:text-ink'}`}
                    aria-label={selected ? `Désélectionner la photo ${index + 1}` : `Sélectionner la photo ${index + 1}`}
                    aria-pressed={selected}
                    title={selected ? 'Désélectionner' : 'Sélectionner'}
                  >
                    {selected ? <CheckSquare size={18} /> : <Square size={18} />}
                  </button>
                  {isApple && canShareFiles ? (
                    <button
                      type="button"
                      onClick={() => downloadSinglePhoto(photo, index)}
                      disabled={downloading}
                      className="absolute bottom-2 right-2 inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition hover:bg-gold hover:text-ink"
                      title="Enregistrer cette photo"
                      aria-label={`Enregistrer la photo ${index + 1}`}
                    >
                      <Download size={17} />
                    </button>
                  ) : (
                    <a
                      href={albumPhotoDownloadUrl(album.slug, photo._id, code)}
                      download={photoFilename(album.name, photo.order ?? index)}
                      className="absolute bottom-2 right-2 inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition hover:bg-gold hover:text-ink"
                      title="Télécharger cette photo"
                      aria-label={`Télécharger la photo ${index + 1}`}
                    >
                      <Download size={17} />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <footer className="mt-12 border-t border-line pt-5 text-center text-sm text-muted">
        Créé avec <Link to="/" className="font-medium text-gold hover:underline">{APP_NAME}</Link> · Partagez vos plus beaux souvenirs
      </footer>

      {lightbox !== null && photos[lightbox] && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/95 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Aperçu grand format"
        >
          <div className="flex items-center justify-between gap-2 text-white">
            <span className="text-sm text-white/80">
              {lightbox + 1} / {photos.length}
            </span>
            <div className="flex items-center gap-2">
              {isApple && canShareFiles ? (
                <button
                  type="button"
                  onClick={() => downloadSinglePhoto(photos[lightbox], lightbox)}
                  disabled={downloading}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white/15 text-white hover:bg-gold hover:text-ink"
                  title="Enregistrer dans Photos"
                  aria-label="Enregistrer la photo"
                >
                  <Download size={18} />
                </button>
              ) : (
                <a
                  href={albumPhotoDownloadUrl(album.slug, photos[lightbox]._id, code)}
                  download={photoFilename(album.name, photos[lightbox].order ?? lightbox)}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white/15 text-white hover:bg-gold hover:text-ink"
                  title="Télécharger"
                  aria-label="Télécharger la photo"
                >
                  <Download size={18} />
                </a>
              )}
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white/15 text-white"
                aria-label="Fermer"
              >
                <X size={22} />
              </button>
            </div>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center py-3">
            {photos.length > 1 && (
              <button
                type="button"
                onClick={() => navigatePhoto(-1)}
                className="absolute left-0 z-10 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white/15 text-white hover:bg-gold hover:text-ink"
                aria-label="Photo précédente"
              >
                <ChevronLeft size={24} />
              </button>
            )}
            <img
              src={photos[lightbox].url}
              alt={photos[lightbox].filename || `Photo ${lightbox + 1}`}
              className="max-h-full max-w-full rounded-lg object-contain"
            />
            {photos.length > 1 && (
              <button
                type="button"
                onClick={() => navigatePhoto(1)}
                className="absolute right-0 z-10 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white/15 text-white hover:bg-gold hover:text-ink"
                aria-label="Photo suivante"
              >
                <ChevronRight size={24} />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

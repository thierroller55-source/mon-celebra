export const EVENT_STATUS_LABELS = {
  draft: 'Brouillon',
  published: 'Publie',
  unpublished: 'Depublie',
  archived: 'Archive',
};

export const VISIBILITY_LABELS = {
  public: 'Public',
  private: 'Prive (lien)',
  password: 'Protege par mot de passe',
};

export const PLACE_TYPES = [
  { value: 'mosquee', label: 'Mosquee' },
  { value: 'eglise', label: 'Eglise' },
  { value: 'salle_reception', label: 'Salle de reception' },
  { value: 'hotel', label: 'Hotel' },
  { value: 'domicile', label: 'Domicile' },
  { value: 'restaurant', label: 'Restaurant' },
  { value: 'exterieur', label: 'Espace exterieur' },
  { value: 'entreprise', label: 'Entreprise / Bureau' },
  { value: 'ecole_universite', label: 'Ecole / Universite' },
  { value: 'autre', label: 'Autre' },
];

/**
 * Les categories proviennent desormais de l'API (/api/categories).
 * Utiliser `categoryService.list()` ; plus de liste codee en dur.
 */

/** Taille maximale d'un fichier audio importe (limite technique de stockage). */
export const MAX_AUDIO_SIZE_MB = 25;

/**
 * Extensions explicites : Safari/iOS interprete accept="audio/*" comme video/*
 * sur certains fichiers (WebKit bug 242110), ce qui masque les vrais audio.
 */
export const AUDIO_EXTENSIONS = Object.freeze(['.mp3', '.m4a', '.aac', '.wav', '.ogg', '.webm']);
export const AUDIO_ACCEPT = AUDIO_EXTENSIONS.join(',');

export const AUDIO_MIME_BY_EXTENSION = Object.freeze({
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.webm': 'audio/webm',
});

export const AUDIO_EXTENSION_BY_MIME_TYPE = Object.freeze({
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/x-mpeg': '.mp3',
  'audio/mpga': '.mp3',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/m4a': '.m4a',
  'audio/aac': '.aac',
  'audio/x-aac': '.aac',
  'audio/aacp': '.aac',
  'audio/vnd.dlna.adts': '.aac',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/wave': '.wav',
  'audio/vnd.wave': '.wav',
  'audio/ogg': '.ogg',
  'audio/webm': '.webm',
  'audio/x-webm': '.webm',
});

export const AUDIO_MIME_TYPES = Object.freeze([
  'audio/mpeg',
  'audio/mp3',
  'audio/x-mpeg',
  'audio/mpga',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/vnd.wave',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/aac',
  'audio/x-aac',
  'audio/aacp',
  'audio/vnd.dlna.adts',
  'audio/ogg',
  'audio/webm',
  'audio/x-webm',
]);

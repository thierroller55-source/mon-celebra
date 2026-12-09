/**
 * Catalogue des 50 modeles d'affiches Mon Celebra.
 * 10 categories x 5 modeles, avec une repartition de 3 gratuits et 2 premium.
 *
 * Ce fichier est la source unique utilisee par le seed backend et par le
 * generateur d'apercus SVG (scripts/generate-template-previews.mjs).
 */

const STYLES = {
  elegant: {
    primaryColor: '#B08D57',
    secondaryColor: '#1F2937',
    background: '#FFF9F0',
    accentColor: '#E2C792',
    textColor: '#1F2937',
    fontHeading: 'Playfair Display',
    fontBody: 'Inter',
  },
  romantic: {
    primaryColor: '#C98B9B',
    secondaryColor: '#4A2C3A',
    background: '#FFF5F7',
    accentColor: '#F0C9D2',
    textColor: '#4A2C3A',
    fontHeading: 'Cormorant Garamond',
    fontBody: 'Inter',
  },
  luxury: {
    primaryColor: '#C9A227',
    secondaryColor: '#0F172A',
    background: '#0B1020',
    accentColor: '#F3D27A',
    textColor: '#F8FAFC',
    fontHeading: 'Cinzel',
    fontBody: 'Inter',
  },
  modern: {
    primaryColor: '#2563EB',
    secondaryColor: '#0F172A',
    background: '#F8FAFC',
    accentColor: '#93C5FD',
    textColor: '#0F172A',
    fontHeading: 'Poppins',
    fontBody: 'Inter',
  },
  minimal: {
    primaryColor: '#111827',
    secondaryColor: '#6B7280',
    background: '#FFFFFF',
    accentColor: '#E5E7EB',
    textColor: '#111827',
    fontHeading: 'Inter',
    fontBody: 'Inter',
  },
  fun: {
    primaryColor: '#F97316',
    secondaryColor: '#7C2D12',
    background: '#FFF7ED',
    accentColor: '#FDBA74',
    textColor: '#7C2D12',
    fontHeading: 'Baloo 2',
    fontBody: 'Inter',
  },
  party: {
    primaryColor: '#DB2777',
    secondaryColor: '#4C0519',
    background: '#FDF2F8',
    accentColor: '#F9A8D4',
    textColor: '#4C0519',
    fontHeading: 'Poppins',
    fontBody: 'Inter',
  },
  kids: {
    primaryColor: '#22C55E',
    secondaryColor: '#14532D',
    background: '#F0FDF4',
    accentColor: '#86EFAC',
    textColor: '#14532D',
    fontHeading: 'Baloo 2',
    fontBody: 'Nunito',
  },
  baby: {
    primaryColor: '#3B82F6',
    secondaryColor: '#1E3A8A',
    background: '#EFF6FF',
    accentColor: '#BFDBFE',
    textColor: '#1E3A8A',
    fontHeading: 'Nunito',
    fontBody: 'Inter',
  },
  floral: {
    primaryColor: '#E11D48',
    secondaryColor: '#4C0519',
    background: '#FFF1F2',
    accentColor: '#FDA4AF',
    textColor: '#4C0519',
    fontHeading: 'Cormorant Garamond',
    fontBody: 'Inter',
  },
  prestige: {
    primaryColor: '#C9A227',
    secondaryColor: '#0F172A',
    background: '#0F172A',
    accentColor: '#F3D27A',
    textColor: '#F8FAFC',
    fontHeading: 'Cinzel',
    fontBody: 'Inter',
  },
  academique: {
    primaryColor: '#B45309',
    secondaryColor: '#7C2D12',
    background: '#FFFBEB',
    accentColor: '#FCD34D',
    textColor: '#7C2D12',
    fontHeading: 'Merriweather',
    fontBody: 'Inter',
  },
  festif: {
    primaryColor: '#EA580C',
    secondaryColor: '#7C2D12',
    background: '#FFF7ED',
    accentColor: '#FB923C',
    textColor: '#7C2D12',
    fontHeading: 'Baloo 2',
    fontBody: 'Inter',
  },
  traditionnel: {
    primaryColor: '#8B5E34',
    secondaryColor: '#3B2416',
    background: '#FDF6EC',
    accentColor: '#D6B07A',
    textColor: '#3B2416',
    fontHeading: 'Merriweather',
    fontBody: 'Inter',
  },
  pastel: {
    primaryColor: '#60A5FA',
    secondaryColor: '#1E3A8A',
    background: '#F0F9FF',
    accentColor: '#BAE6FD',
    textColor: '#1E3A8A',
    fontHeading: 'Nunito',
    fontBody: 'Inter',
  },
  bebe: {
    primaryColor: '#EC4899',
    secondaryColor: '#831843',
    background: '#FDF2F8',
    accentColor: '#F9A8D4',
    textColor: '#831843',
    fontHeading: 'Nunito',
    fontBody: 'Inter',
  },
  concert: {
    primaryColor: '#7C3AED',
    secondaryColor: '#111827',
    background: '#111827',
    accentColor: '#A78BFA',
    textColor: '#F9FAFB',
    fontHeading: 'Poppins',
    fontBody: 'Inter',
  },
  night: {
    primaryColor: '#818CF8',
    secondaryColor: '#0B1020',
    background: '#0B1020',
    accentColor: '#C7D2FE',
    textColor: '#F8FAFC',
    fontHeading: 'Poppins',
    fontBody: 'Inter',
  },
  corporate: {
    primaryColor: '#0F62FE',
    secondaryColor: '#0F172A',
    background: '#EFF6FF',
    accentColor: '#60A5FA',
    textColor: '#0F172A',
    fontHeading: 'Inter',
    fontBody: 'Inter',
  },
  conference: {
    primaryColor: '#1D4ED8',
    secondaryColor: '#1E1B4B',
    background: '#EEF2FF',
    accentColor: '#A5B4FC',
    textColor: '#1E1B4B',
    fontHeading: 'Inter',
    fontBody: 'Inter',
  },
  tech: {
    primaryColor: '#06B6D4',
    secondaryColor: '#164E63',
    background: '#ECFEFF',
    accentColor: '#67E8F9',
    textColor: '#164E63',
    fontHeading: 'Poppins',
    fontBody: 'Inter',
  },
  business: {
    primaryColor: '#C9A227',
    secondaryColor: '#111827',
    background: '#111827',
    accentColor: '#F3D27A',
    textColor: '#F9FAFB',
    fontHeading: 'Playfair Display',
    fontBody: 'Inter',
  },
  sobre: {
    primaryColor: '#374151',
    secondaryColor: '#111827',
    background: '#F3F4F6',
    accentColor: '#9CA3AF',
    textColor: '#111827',
    fontHeading: 'Merriweather',
    fontBody: 'Inter',
  },
  classique: {
    primaryColor: '#4B5563',
    secondaryColor: '#1F2937',
    background: '#F9FAFB',
    accentColor: '#D1D5DB',
    textColor: '#1F2937',
    fontHeading: 'Merriweather',
    fontBody: 'Inter',
  },
};

/** Alias historiques utilises par certains componentKey existants. */
export const TEMPLATE_STYLES = Object.freeze({
  ...STYLES,
  romantique: STYLES.romantic,
  moderne: STYLES.modern,
  minimaliste: STYLES.minimal,
  luxe: STYLES.luxury,
});

export const TEMPLATE_CATEGORIES = Object.freeze({
  mariage: {
    label: 'Mariage',
    motif: 'rings',
    title: 'Aïcha & Mamadou',
    subtitle: 'Nous avons la joie de vous convier à notre mariage',
    date: 'Samedi 12 Décembre 2026',
    place: 'Salle de réception Royal, Dakar',
  },
  anniversaire: {
    label: 'Anniversaire',
    motif: 'balloons',
    title: 'Joy',
    subtitle: 'Venez célébrer ses 10 ans',
    date: 'Dimanche 20 Septembre 2026',
    place: 'Domicile familiale, Almadies',
  },
  bapteme: {
    label: 'Baptême',
    motif: 'candle',
    title: 'Petit Emeka',
    subtitle: 'Baptême chrétien',
    date: 'Samedi 18 Juillet 2026',
    place: 'Paroisse Saint-Joseph, Dakar',
  },
  graduation: {
    label: 'Graduation',
    motif: 'cap',
    title: 'Promotion 2026',
    subtitle: 'Cérémonie de remise des diplômes',
    date: 'Vendredi 26 Juin 2026',
    place: 'Campus UCAD, Dakar',
  },
  fiancailles: {
    label: 'Fiançailles',
    motif: 'diamond',
    title: 'Awa & Cheikh',
    subtitle: 'Cérémonie de fiançailles',
    date: 'Samedi 14 Novembre 2026',
    place: 'Salon Prestige, Saly',
  },
  'baby-shower': {
    label: 'Baby Shower',
    motif: 'carriage',
    title: 'Baby Shower',
    subtitle: 'Un petit ange est en chemin',
    date: 'Dimanche 5 Avril 2026',
    place: 'Résidence Les Palmiers, Dakar',
  },
  soiree: {
    label: 'Soirée',
    motif: 'disco',
    title: 'Nuit Blanche',
    subtitle: 'Une soirée inoubliable',
    date: 'Samedi 31 Octobre 2026',
    place: 'Rooftop Horizon, Dakar',
  },
  inauguration: {
    label: 'Inauguration',
    motif: 'building',
    title: 'Grande Ouverture',
    subtitle: 'Inauguration officielle',
    date: 'Jeudi 10 Septembre 2026',
    place: 'Espace Celebra, Dakar',
  },
  'evenement-professionnel': {
    label: 'Événement professionnel',
    motif: 'briefcase',
    title: 'Forum Business 2026',
    subtitle: 'Conférence & networking',
    date: 'Mardi 17 Mars 2026',
    place: 'Centre de conférences, Diamniadio',
  },
  commemoration: {
    label: 'Commémoration',
    motif: 'dove',
    title: 'En mémoire',
    subtitle: 'Cérémonie de commémoration',
    date: 'Dimanche 8 Février 2026',
    place: 'Jardin du souvenir, Dakar',
  },
});

const ENTRIES = [
  // Mariage
  ['mariage', 'Élégance dorée', 'elegant', false],
  ['mariage', 'Romantique', 'romantic', true],
  ['mariage', 'Luxe', 'luxury', true],
  ['mariage', 'Moderne', 'modern', false],
  ['mariage', 'Minimaliste', 'minimal', false],

  // Anniversaire
  ['anniversaire', 'Festif', 'fun', false],
  ['anniversaire', 'Fête', 'party', true],
  ['anniversaire', 'Élégant', 'elegant', true],
  ['anniversaire', 'Moderne', 'modern', false],
  ['anniversaire', 'Enfants', 'kids', false],

  // Baptême
  ['bapteme', 'Baby', 'baby', false],
  ['bapteme', 'Élégant', 'elegant', false],
  ['bapteme', 'Minimaliste', 'minimal', false],
  ['bapteme', 'Floral', 'floral', true],
  ['bapteme', 'Prestige', 'prestige', true],

  // Graduation
  ['graduation', 'Moderne', 'modern', false],
  ['graduation', 'Élégant', 'elegant', false],
  ['graduation', 'Académique', 'academique', true],
  ['graduation', 'Minimaliste', 'minimal', false],
  ['graduation', 'Festif', 'festif', true],

  // Fiançailles
  ['fiancailles', 'Romantique', 'romantique', true],
  ['fiancailles', 'Floral', 'floral', false],
  ['fiancailles', 'Traditionnel', 'traditionnel', false],
  ['fiancailles', 'Élégant', 'elegant', false],
  ['fiancailles', 'Luxe', 'luxe', true],

  // Baby shower
  ['baby-shower', 'Pastel', 'pastel', false],
  ['baby-shower', 'Floral', 'floral', true],
  ['baby-shower', 'Bébé', 'bebe', true],
  ['baby-shower', 'Minimaliste', 'minimal', false],
  ['baby-shower', 'Élégant', 'elegant', false],

  // Soirée
  ['soiree', 'Party', 'party', false],
  ['soiree', 'Concert', 'concert', true],
  ['soiree', 'Night', 'night', true],
  ['soiree', 'Élégant', 'elegant', false],
  ['soiree', 'Minimaliste', 'minimal', false],

  // Inauguration
  ['inauguration', 'Corporate', 'corporate', true],
  ['inauguration', 'Moderne', 'moderne', false],
  ['inauguration', 'Élégant', 'elegant', false],
  ['inauguration', 'Minimaliste', 'minimaliste', false],
  ['inauguration', 'Luxe', 'luxe', true],

  // Événement professionnel
  ['evenement-professionnel', 'Corporate', 'corporate', false],
  ['evenement-professionnel', 'Conférence', 'conference', true],
  ['evenement-professionnel', 'Tech', 'tech', true],
  ['evenement-professionnel', 'Business', 'business', false],
  ['evenement-professionnel', 'Minimaliste', 'minimaliste', false],

  // Commémoration
  ['commemoration', 'Sobre', 'sobre', true],
  ['commemoration', 'Classique', 'classique', true],
  ['commemoration', 'Floral', 'floral', false],
  ['commemoration', 'Minimaliste', 'minimaliste', false],
  ['commemoration', 'Élégant', 'elegant', false],
];

export const TEMPLATE_CATALOG = Object.freeze(
  ENTRIES.map(([categorySlug, name, style, isPremium], index) => {
    const componentKey = `${categorySlug}-${style}`;
    return Object.freeze({
      categorySlug,
      name,
      style,
      componentKey,
      isPremium,
      order: (index % 5) + 1,
      thumbnail: `/template-previews/${componentKey}.svg`,
      canvaUrl: null,
      layout: TEMPLATE_STYLES[style],
    });
  }),
);

export const TEMPLATE_CATEGORY_SLUGS = Object.freeze(Object.keys(TEMPLATE_CATEGORIES));

/** Anciens modeles seedes qui ne font plus partie du catalogue de 50. */
export const LEGACY_TEMPLATE_KEYS = Object.freeze([
  'mariage-traditional',
  'autres-universel',
  'autres-moderne',
  'autres-elegant',
  'autres-festif',
  'autres-minimaliste',
  'baby-shower-minimaliste',
  'graduation-moderne',
  'graduation-minimaliste',
  'soiree-minimaliste',
]);

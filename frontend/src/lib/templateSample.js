const SAMPLES = {
  mariage: {
    title: 'Aïcha & Mamadou',
    tagline: 'Nous avons la joie de vous convier à notre mariage',
  },
  anniversaire: {
    title: 'Les 10 ans de Joy',
    tagline: 'Venez célébrer ce grand jour avec nous',
  },
  bapteme: {
    title: 'Baptême de Petit Emeka',
    tagline: 'Baptême chrétien',
  },
  graduation: {
    title: 'Promotion 2026',
    tagline: 'Cérémonie de remise des diplômes',
  },
  fiancailles: {
    title: 'Awa & Cheikh',
    tagline: 'Cérémonie de fiançailles',
  },
  'baby-shower': {
    title: 'Baby Shower',
    tagline: 'Un petit ange est en chemin',
  },
  soiree: {
    title: 'Nuit Blanche',
    tagline: 'Une soirée inoubliable',
  },
  inauguration: {
    title: 'Grande Ouverture',
    tagline: 'Inauguration officielle',
  },
  'evenement-professionnel': {
    title: 'Forum Business 2026',
    tagline: 'Conférence & networking',
  },
  commemoration: {
    title: 'En mémoire',
    tagline: 'Cérémonie de commémoration',
  },
};

const DEFAULT_SAMPLE = {
  title: 'Votre événement',
  tagline: 'Un aperçu de votre future invitation',
};

/**
 * Construit un evenement d'exemple pour l'aperçu d'un modele. Les donnees
 * seront remplacees par celles de l'utilisateur lors de la creation.
 */
export function buildTemplateSample(template, category) {
  const layout = template?.layout || {};
  const categorySlug = template?.categorySlug || category?.slug || '';
  const sample = SAMPLES[categorySlug] || DEFAULT_SAMPLE;

  const date = new Date();
  date.setDate(date.getDate() + 45);
  date.setHours(18, 0, 0, 0);

  return {
    _id: `preview-${template?._id || 'modele'}`,
    slug: '',
    title: sample.title,
    tagline: sample.tagline,
    description:
      "Voici un aperçu de votre invitation. À l'étape suivante, vous remplacerez ces informations par les vôtres : titre, date, lieu, programme, photos et détails de votre événement.",
    date: date.toISOString(),
    startTime: '18:00',
    location: {
      label: 'Lieu de l’événement',
      name: 'Salle de réception',
      address: 'Dakar, Sénégal',
    },
    design: {
      primaryColor: layout.primaryColor || '#B08D57',
      secondaryColor: layout.secondaryColor || '#1F2937',
    },
    details: {},
    program: [
      { time: '18:00', title: 'Accueil des invités' },
      { time: '19:00', title: 'Cérémonie' },
      { time: '20:30', title: 'Dîner & célébration' },
    ],
    gallery: [],
    settings: {
      countdownEnabled: false,
      rsvpEnabled: false,
      guestbookEnabled: false,
    },
    stats: {},
    category: categorySlug,
  };
}

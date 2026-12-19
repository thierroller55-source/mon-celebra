const TONES = {
  neutral: 'border-line bg-glass text-muted',
  gold: 'border-gold/40 bg-gold/15 text-gold',
  success: 'border-success/40 bg-success/15 text-success',
  danger: 'border-danger/40 bg-danger/15 text-danger',
};

const LABELS = {
  premium: 'gold',
  gratuit: 'success',
  publié: 'success',
  published: 'success',
  brouillon: 'neutral',
  draft: 'neutral',
  privé: 'danger',
  private: 'danger',
};

export default function Badge({ tone = 'neutral', children, className = '', ...props }) {
  const resolved = TONES[LABELS[String(children).toLowerCase()] || tone] || TONES.neutral;

  return <span className={`badge ${resolved} ${className}`} {...props}>{children}</span>;
}

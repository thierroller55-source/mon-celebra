import GlassCard from './GlassCard.jsx';

export default function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <GlassCard className={`flex flex-col items-center gap-4 px-6 py-10 text-center ${className}`}>
      {Icon ? (
        <span className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-pill border border-line bg-glass text-gold">
          <Icon size={24} aria-hidden="true" />
        </span>
      ) : null}
      <div className="space-y-2">
        <h3 className="text-2xl font-bold">{title}</h3>
        {description ? <p className="mx-auto max-w-prose text-muted">{description}</p> : null}
      </div>
      {action}
    </GlassCard>
  );
}

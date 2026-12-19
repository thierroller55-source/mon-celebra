export default function PlanBadge({ plan, className = '' }) {
  const isPro = plan === 'pro';
  const isPass = plan === 'event_pass';
  if (!isPro && !isPass) {
    return <span className={`rounded-full bg-surface-solid/60 px-2 py-0.5 text-xs text-muted ${className}`}>Gratuit</span>;
  }
  return (
    <span className={`rounded-full bg-gold/10 px-2 py-0.5 text-xs text-gold ${className}`}>
      {isPro ? 'Pro' : 'Pass Événement'}
    </span>
  );
}

export default function UsageMeter({ label, used, limit, className = '' }) {
  if (limit === null || limit === undefined) {
    return (
      <div className={`text-sm ${className}`}>
        <div className="flex items-center justify-between mb-1">
          <span>{label}</span>
          <span className="text-muted">Illimité</span>
        </div>
      </div>
    );
  }
  const pct = Math.min(100, Math.max(0, (used / limit) * 100));
  return (
    <div className={`text-sm ${className}`}>
      <div className="flex items-center justify-between mb-1">
        <span>{label}</span>
        <span className="text-muted">{used}/{limit}</span>
      </div>
      <div className="h-2 rounded-full bg-surface-solid/70 overflow-hidden">
        <div className="h-full bg-gold" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

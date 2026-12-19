const TONES = {
  default: 'border-line bg-glass',
  solid: 'border-line bg-surface',
  quiet: 'border-transparent bg-glass',
};

export default function GlassCard({ as: Component = 'div', tone = 'default', className = '', children, ...props }) {
  return (
    <Component className={`glass-card min-w-0 ${TONES[tone] || TONES.default} ${className}`} {...props}>
      {children}
    </Component>
  );
}

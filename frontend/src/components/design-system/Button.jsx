import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary: 'btn-primary',
  outline: 'btn-outline',
  quiet: 'btn-quiet',
  danger: 'btn-danger',
};

const SIZES = {
  sm: 'min-h-[44px] px-4 py-2',
  md: 'min-h-[48px] px-6 py-3',
  lg: 'min-h-[52px] px-7 py-3',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  icon: Icon,
  iconPosition = 'left',
  className = '',
  children,
  ...props
}) {
  const icon = Icon ? <Icon size={20} aria-hidden="true" className="shrink-0" /> : null;

  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 size={20} aria-hidden="true" className="shrink-0 animate-spin" />
      ) : (
        iconPosition === 'left' && icon
      )}
      {children}
      {!loading && iconPosition === 'right' && icon}
    </button>
  );
}

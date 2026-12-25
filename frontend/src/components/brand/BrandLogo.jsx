import { useEffect, useState } from 'react';
import {
  BRAND_LOGO_ALT,
  BRAND_LOGO_FULL,
  BRAND_LOGO_FULL_WEBP,
  BRAND_LOGO_MARK,
  BRAND_LOGO_MARK_WEBP,
} from '../../lib/brandAssets.js';

const FULL_WIDTH = 1536;
const FULL_HEIGHT = 795;
const MARK_WIDTH = 512;
const MARK_HEIGHT = 148;

function sourceFor(variant) {
  if (variant === 'mark') {
    return { png: BRAND_LOGO_MARK, webp: BRAND_LOGO_MARK_WEBP, width: MARK_WIDTH, height: MARK_HEIGHT };
  }
  return { png: BRAND_LOGO_FULL, webp: BRAND_LOGO_FULL_WEBP, width: FULL_WIDTH, height: FULL_HEIGHT };
}

function FullLogo({ className, priority, sizes }) {
  const [failed, setFailed] = useState(false);
  const { png, webp, width, height } = sourceFor('full');

  if (failed) {
    return <span className="font-heading font-bold text-gold">Mon Celebra</span>;
  }

  return (
    <picture>
      <source srcSet={webp} type="image/webp" />
      <img
        src={png}
        alt={BRAND_LOGO_ALT}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        sizes={sizes}
        onError={() => setFailed(true)}
        className={`block h-auto max-w-full object-contain ${className || ''}`.trim()}
      />
    </picture>
  );
}

function MarkLogo({ className, priority, sizes }) {
  const [failed, setFailed] = useState(false);
  const { png, webp, width, height } = sourceFor('mark');

  if (failed) {
    return <span className="font-heading font-bold text-gold">MC</span>;
  }

  return (
    <picture>
      <source srcSet={webp} type="image/webp" />
      <img
        src={png}
        alt={BRAND_LOGO_ALT}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        sizes={sizes}
        onError={() => setFailed(true)}
        className={`block h-auto max-w-full object-contain ${className || ''}`.trim()}
      />
    </picture>
  );
}

export default function BrandLogo({
  variant = 'full',
  responsive = false,
  className = '',
  fullClassName = '',
  markClassName = '',
  priority = false,
  sizes = '100vw',
}) {
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    if (!responsive) return undefined;
    const media = window.matchMedia('(max-width: 420px)');
    const sync = () => setCompact(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [responsive]);

  if (responsive) {
    return (
      <>
        <span className={compact ? 'hidden' : 'inline-flex min-w-0 items-center'}>
          <FullLogo className={`${className} ${fullClassName}`.trim()} priority={priority} sizes={sizes} />
        </span>
        <span className={compact ? 'inline-flex min-w-0 items-center' : 'hidden'}>
          <MarkLogo className={`${className} ${markClassName}`.trim()} priority={priority} sizes={sizes} />
        </span>
      </>
    );
  }

  if (variant === 'mark') {
    return <MarkLogo className={className} priority={priority} sizes={sizes} />;
  }

  return <FullLogo className={className} priority={priority} sizes={sizes} />;
}

import { useState } from 'react';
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

function LogoImage({ variant, className, priority, sizes }) {
  const [failed, setFailed] = useState(false);
  const { png, webp, width, height } = sourceFor(variant);

  if (failed) {
    return (
      <span className={`font-heading font-bold leading-none text-gold ${className || ''}`.trim()}>
        {variant === 'mark' ? 'MC' : 'Mon Celebra'}
      </span>
    );
  }

  return (
    <picture className="block min-w-0 max-w-full">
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
        className={`block max-h-full max-w-full object-contain ${className || ''}`.trim()}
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
  if (responsive) {
    return (
      <>
        <span className="hidden min-w-0 max-w-full items-center sm:inline-flex">
          <LogoImage variant="full" className={`${className} ${fullClassName}`.trim()} priority={priority} sizes={sizes} />
        </span>
        <span className="inline-flex min-w-0 max-w-full items-center sm:hidden">
          <LogoImage variant="mark" className={`${className} ${markClassName}`.trim()} priority={priority} sizes={sizes} />
        </span>
      </>
    );
  }

  return <LogoImage variant={variant} className={className} priority={priority} sizes={sizes} />;
}


#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  TEMPLATE_CATALOG,
  TEMPLATE_CATEGORIES,
  TEMPLATE_STYLES,
} from '../backend/seed/templateCatalog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '../frontend/public/template-previews');

const XML_ENTITIES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

function escapeXml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => XML_ENTITIES[char]);
}

function fitSize(text, maxWidth, maxSize, minSize = 28) {
  const length = [...String(text)].length || 1;
  return Math.max(minSize, Math.min(maxSize, Math.round(maxWidth / (length * 0.56))));
}

function motif(kind, palette, premium) {
  const stroke = palette.primaryColor;
  const accent = palette.accentColor || palette.primaryColor;
  const soft = palette.textColor || palette.secondaryColor;
  const common = `fill="none" stroke="${stroke}" stroke-linecap="round" stroke-linejoin="round"`;
  const fills = `fill="${accent}" stroke="none"`;

  const shapes = {
    rings: `
      <circle cx="-34" cy="0" r="46" ${common}/>
      <circle cx="34" cy="0" r="46" ${common}/>
      <path d="M-78 -18c-16 18-16 38 0 52" ${common} opacity=".45"/>
      <path d="M78 -18c16 18 16 38 0 52" ${common} opacity=".45"/>
    `,
    balloons: `
      <ellipse cx="-56" cy="-22" rx="34" ry="44" ${fills} opacity=".9"/>
      <ellipse cx="0" cy="-52" rx="38" ry="50" ${fills} opacity=".75"/>
      <ellipse cx="58" cy="-14" rx="32" ry="42" ${fills} opacity=".9"/>
      <path d="M-56 22c-6 30-18 44-30 62M0 2c0 34 0 48 8 70M58 28c8 26 20 38 32 54" ${common} stroke-width="3"/>
    `,
    candle: `
      <rect x="-28" y="-28" width="56" height="104" rx="8" ${common}/>
      <path d="M0 -42c-16-18 8-28 0-48 18 18 20 34 0 48z" fill="${accent}" stroke="none"/>
      <path d="M-50 82h100" ${common} opacity=".55"/>
      <circle cx="-58" cy="-44" r="7" fill="${stroke}" opacity=".55"/>
      <circle cx="58" cy="-44" r="7" fill="${stroke}" opacity=".55"/>
    `,
    cap: `
      <path d="M-92 -20 0 -62l92 42-92 42z" ${common}/>
      <path d="M-48 4v34c0 18 96 18 96 0V4" ${common}/>
      <path d="M78 -2v62" ${common}/>
      <circle cx="78" cy="68" r="7" fill="${accent}" stroke="none"/>
    `,
    diamond: `
      <path d="M0 -64 72 -12 0 76-72-12z" ${common}/>
      <path d="M-72-12H72M0-64l32 52L0 76-32-12z" ${common} opacity=".55"/>
      <circle cx="0" cy="-2" r="86" ${common} opacity=".25"/>
    `,
    carriage: `
      <path d="M-72-30h144l-18 70h-108z" ${common}/>
      <path d="M-88 40h176" ${common}/>
      <circle cx="-46" cy="54" r="22" ${common}/>
      <circle cx="46" cy="54" r="22" ${common}/>
      <path d="M0-30v-32M-18-62h36" ${common}/>
      <circle cx="0" cy="-74" r="8" fill="${accent}" stroke="none"/>
    `,
    disco: `
      <circle cx="0" cy="0" r="58" ${common}/>
      <path d="M-58 0h116M0-58v116M-41-41l82 82M41-41l-82 82" ${common} opacity=".55"/>
      <path d="M-112-78l-24-18M112-78l24-18M-112 78l-24 18M112 78l24 18" ${common} stroke-width="3" opacity=".65"/>
      <circle cx="-116" cy="-102" r="5" fill="${accent}" stroke="none"/>
      <circle cx="116" cy="-102" r="5" fill="${accent}" stroke="none"/>
    `,
    building: `
      <rect x="-86" y="-24" width="172" height="102" ${common}/>
      <rect x="-38" y="-68" width="76" height="44" ${common}/>
      <path d="M-150 78h300" ${common} opacity=".65"/>
      <path d="M-58-4h20v20h-20zM-10-4h20v20h-20zM38-4h20v20h-20z" fill="${accent}" stroke="none"/>
      <path d="M-58 34h20v20h-20zM-10 34h20v20h-20zM38 34h20v20h-20z" fill="${accent}" stroke="none"/>
    `,
    briefcase: `
      <rect x="-88" y="-20" width="176" height="96" rx="10" ${common}/>
      <path d="M-32-20v-24h64v24M-88 20h176" ${common}/>
      <circle cx="0" cy="20" r="9" fill="${accent}" stroke="none"/>
      <path d="M-120 76h240" ${common} opacity=".5"/>
    `,
    dove: `
      <path d="M-84 8c28-34 64-42 88-34-10-22 6-42 28-50 12 24 12 42 4 58 24 2 44 14 60 34-30-6-52 0-72 16-22 18-54 20-82 6 18-10 26-22 30-34-18 8-36 10-56 4z" ${common}/>
      <path d="M24-48c18-18 42-22 66-14" ${common} opacity=".5"/>
      <path d="M-118 58c30 20 70 26 108 18" ${common} stroke-width="3" opacity=".5"/>
    `,
    hearts: `
      <path d="M0 58C-58 18-74-16-52-42c18-22 42-8 52 10 10-18 34-32 52-10 22 26 6 60-52 100z" ${common}/>
      <path d="M-92-58c-14-18 4-36 20-22M92-58c14-18-4-36-20-22" ${common} opacity=".45"/>
    `,
    laurel: `
      <path d="M-78 48c-30-36-26-92 14-124M78 48c30-36 26-92-14-124" ${common}/>
      <path d="M-70 22c-18-4-28 6-30 22 16 2 28-6 30-22zM-58-14c-18-6-30 4-34 20 16 4 30-4 34-20zM-44-50c-16-8-30 0-36 14 14 8 30 2 36-14zM70 22c18-4 28 6 30 22-16 2-28-6-30-22zM58-14c18-6 30 4 34 20-16 4-30-4-34-20zM44-50c16-8 30 0 36 14-14 8-30 2-36-14z" fill="${accent}" stroke="none"/>
    `,
    lines: `
      <path d="M-96-48h192M-96-16h192M-96 16h192M-96 48h192" ${common} opacity=".55"/>
      <path d="M-96-48l32 32M-64-48l32 32M-32-48l32 32M0-48l32 32M32-48l32 32M64-48l32 32" ${common} stroke-width="2" opacity=".28"/>
    `,
    circle: `
      <circle cx="0" cy="0" r="58" ${common}/>
      <circle cx="0" cy="0" r="26" ${common} opacity=".5"/>
      <path d="M-98 0h196" ${common} opacity=".35"/>
    `,
  };

  const sparkles = premium
    ? `
      <g fill="${accent}" stroke="none">
        <path d="M-150-70l6 18 18 6-18 6-6 18-6-18-18-6 18-6z"/>
        <path d="M150-70l6 18 18 6-18 6-6 18-6-18-18-6 18-6z"/>
        <path d="M-132 82l4 12 12 4-12 4-4 12-4-12-12-4 12-4z"/>
        <path d="M132 82l4 12 12 4-12 4-4 12-4-12-12-4 12-4z"/>
      </g>
    `
    : '';

  return `<g transform="translate(400 236)" stroke-width="4">${shapes[kind] || shapes.circle}${sparkles}</g>`;
}

function premiumSeal(palette, isPremium) {
  if (!isPremium) return '';
  return `
    <g transform="translate(642 1008)">
      <circle r="42" fill="none" stroke="${palette.accentColor}" stroke-width="2" opacity=".9"/>
      <circle r="34" fill="none" stroke="${palette.accentColor}" stroke-width="1" opacity=".55"/>
      <text text-anchor="middle" y="-4" font-family="Georgia, serif" font-size="12" letter-spacing="1.5" fill="${palette.accentColor}">ÉDITION</text>
      <text text-anchor="middle" y="14" font-family="Georgia, serif" font-size="14" font-weight="700" letter-spacing="1" fill="${palette.accentColor}">PREMIUM</text>
    </g>
  `;
}

function renderPoster(template) {
  const palette = TEMPLATE_STYLES[template.style] || TEMPLATE_STYLES.elegant;
  const category = TEMPLATE_CATEGORIES[template.categorySlug];
  const premium = Boolean(template.isPremium);
  const text = palette.textColor || palette.secondaryColor;
  const titleSize = fitSize(category.title, 600, 68, 36);
  const subtitleSize = fitSize(category.subtitle, 610, 23, 17);
  const fontWeight = premium ? 700 : 600;
  const dark = ['luxury', 'prestige', 'concert', 'night', 'business'].includes(template.style);
  const panel = dark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.52)';
  const border = dark ? 'rgba(255,255,255,0.24)' : 'rgba(31,41,55,0.16)';
  const shadow = premium
    ? `<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="8" stdDeviation="16" flood-color="${palette.secondaryColor}" flood-opacity=".18"/></filter>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1120" viewBox="0 0 800 1120" role="img" aria-label="${escapeXml(`${category.label} - ${template.name}`)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${palette.background}"/>
      <stop offset="1" stop-color="${palette.accentColor}" stop-opacity="${dark ? '0.22' : '0.38'}"/>
    </linearGradient>
    <linearGradient id="ribbon" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${palette.primaryColor}"/>
      <stop offset="1" stop-color="${palette.accentColor}"/>
    </linearGradient>
    <pattern id="dots" width="26" height="26" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.4" fill="${palette.primaryColor}" opacity=".14"/>
    </pattern>
    ${shadow}
  </defs>

  <rect width="800" height="1120" fill="url(#bg)"/>
  <rect width="800" height="1120" fill="url(#dots)" opacity=".55"/>
  <circle cx="80" cy="90" r="180" fill="${palette.primaryColor}" opacity=".07"/>
  <circle cx="730" cy="1020" r="230" fill="${palette.accentColor}" opacity=".14"/>

  <rect x="28" y="28" width="744" height="1064" rx="4" fill="none" stroke="${palette.primaryColor}" stroke-width="${premium ? 4 : 3}"/>
  <rect x="44" y="44" width="712" height="1032" rx="2" fill="none" stroke="${palette.primaryColor}" stroke-width="1" opacity=".55"/>
  <rect x="60" y="60" width="680" height="1000" fill="${panel}" stroke="${border}" stroke-width="1"/>

  <path d="M60 60h680" stroke="url(#ribbon)" stroke-width="${premium ? 8 : 5}"/>

  <text x="400" y="128" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="15" font-weight="700" letter-spacing="6" fill="${palette.primaryColor}">${escapeXml(category.label.toUpperCase())}</text>
  ${motif(category.motif, palette, premium)}

  <text x="400" y="482" text-anchor="middle" font-family="${escapeXml(palette.fontHeading)}, Georgia, serif" font-size="${titleSize}" font-weight="${fontWeight}" fill="${text}">${escapeXml(category.title)}</text>
  <text x="400" y="538" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="${subtitleSize}" fill="${text}" opacity=".82">${escapeXml(category.subtitle)}</text>

  <g transform="translate(400 596)">
    <path d="M-160 0h130M30 0h130" stroke="${palette.primaryColor}" stroke-width="1.5" opacity=".65"/>
    <path d="M0-8l8 8-8 8-8-8z" fill="${palette.primaryColor}"/>
  </g>

  <text x="400" y="690" text-anchor="middle" font-family="Georgia, serif" font-size="28" font-style="italic" fill="${palette.primaryColor}">${escapeXml(template.name)}</text>

  <g transform="translate(400 810)">
    <rect x="-230" y="-52" width="460" height="104" rx="52" fill="${dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.72)'}" stroke="${border}"/>
    <text x="0" y="-10" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="12" font-weight="700" letter-spacing="2.5" fill="${palette.primaryColor}">DATE</text>
    <text x="0" y="22" text-anchor="middle" font-family="Georgia, serif" font-size="23" fill="${text}">${escapeXml(category.date)}</text>
  </g>

  <g transform="translate(400 930)">
    <text x="0" y="-6" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="12" font-weight="700" letter-spacing="2.5" fill="${palette.primaryColor}">LIEU</text>
    <text x="0" y="26" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="21" fill="${text}" opacity=".86">${escapeXml(category.place)}</text>
  </g>

  <path d="M230 1002h340" stroke="${palette.primaryColor}" stroke-width="1" opacity=".45"/>
  <text x="400" y="1042" text-anchor="middle" font-family="Georgia, serif" font-size="17" font-weight="700" letter-spacing="3" fill="${palette.primaryColor}">MON CELEBRA</text>
  <text x="400" y="1066" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="11" letter-spacing="1.5" fill="${text}" opacity=".58">Chaque moment mérite d'être célébré</text>

  ${premiumSeal(palette, premium)}
</svg>
`;
}

await fs.mkdir(outDir, { recursive: true });

for (const template of TEMPLATE_CATALOG) {
  const filename = `${template.componentKey}.svg`;
  await fs.writeFile(path.join(outDir, filename), renderPoster(template), 'utf8');
}

console.log(`${TEMPLATE_CATALOG.length} apercus generes dans ${path.relative(process.cwd(), outDir)}`);

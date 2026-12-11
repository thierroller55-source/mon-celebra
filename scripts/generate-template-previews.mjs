#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  TEMPLATE_CATALOG,
  TEMPLATE_CATEGORIES,
  TEMPLATE_CATEGORY_SLUGS,
  TEMPLATE_STYLES,
} from '../backend/seed/templateCatalog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '../frontend/public/template-previews');
const WIDTH = 800;
const HEIGHT = 1120;

const XML_ENTITIES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

const SERIF = "'Times New Roman', Georgia, serif";
const SANS = 'Arial, Helvetica, sans-serif';
const DISPLAY = "'Trebuchet MS', Verdana, sans-serif";
const MONO = "'Courier New', Courier, monospace";

function escapeXml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => XML_ENTITIES[char]);
}

function fitSize(text, maxWidth, maxSize, minSize = 24) {
  const length = [...String(text)].length || 1;
  return Math.max(minSize, Math.min(maxSize, Math.round(maxWidth / (length * 0.55))));
}

function hexToRgb(hex) {
  const value = String(hex || '').replace('#', '');
  const full = value.length === 3 ? value.split('').map((char) => char + char).join('') : value;
  const number = Number.parseInt(full, 16);
  if (Number.isNaN(number)) return { r: 31, g: 41, b: 55 };
  return {
    r: (number >> 16) & 255,
    g: (number >> 8) & 255,
    b: number & 255,
  };
}

function rgba(hex, alpha = 1) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function luminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function fontFamily(name) {
  if (['Playfair Display', 'Cormorant Garamond', 'Cinzel', 'Merriweather'].includes(name)) {
    return SERIF;
  }
  if (['Poppins', 'Baloo 2'].includes(name)) return DISPLAY;
  if (name === 'Nunito') return DISPLAY;
  return SANS;
}

function titleLines(text) {
  const value = String(text || '');
  if (value.length <= 17) return [value];
  if (value.includes(' & ')) return value.split(' & ').map((part, index) => (index ? `& ${part}` : part));
  const words = value.split(' ');
  if (words.length === 3) return [`${words[0]} ${words[1]}`, words[2]];
  const middle = Math.ceil(words.length / 2);
  return [words.slice(0, middle).join(' '), words.slice(middle).join(' ')];
}

function multiline(lines, x, y, size, lineHeight, attrs = '') {
  return lines
    .map(
      (line, index) =>
        `<text x="${x}" y="${y + index * lineHeight}" ${attrs}>${escapeXml(line)}</text>`,
    )
    .join('');
}

function centeredLines(lines, cx, y, size, lineHeight, attrs = '') {
  return multiline(lines, cx, y, size, lineHeight, `text-anchor="middle" ${attrs}`);
}

function sparkle(x, y, size, color, opacity = 0.9) {
  return `<path d="M${x} ${y - size}l${size * 0.22} ${size * 0.78} ${size * 0.78} ${size * 0.22}-${size * 0.78} ${size * 0.22}-${size * 0.22} ${size * 0.78}-${size * 0.22}-${size * 0.78}-${size * 0.78}-${size * 0.22} ${size * 0.78}-${size * 0.22}z" fill="${color}" opacity="${opacity}"/>`;
}

function diamond(x, y, size, color, opacity = 1) {
  return `<path d="M${x} ${y - size}L${x + size} ${y}L${x} ${y + size}L${x - size} ${y}z" fill="${color}" opacity="${opacity}"/>`;
}

function leaf(x, y, size, rotation, color, opacity = 0.75) {
  return `<path d="M0 0C${size * 0.9} ${-size * 0.55} ${size * 1.2} ${size * 0.5} 0 ${size}C${-size * 0.25} ${size * 0.55} ${-size * 0.2} ${size * 0.2} 0 0z" transform="translate(${x} ${y}) rotate(${rotation})" fill="${color}" opacity="${opacity}"/>`;
}

function flower(x, y, size, color, center = null, opacity = 0.9) {
  const petals = [0, 72, 144, 216, 288]
    .map(
      (angle) =>
        `<ellipse cx="0" cy="${-size * 0.52}" rx="${size * 0.3}" ry="${size * 0.52}" transform="rotate(${angle})" fill="${color}" opacity="${opacity}"/>`,
    )
    .join('');
  const dot = center ? `<circle r="${size * 0.2}" fill="${center}"/>` : '';
  return `<g transform="translate(${x} ${y})">${petals}${dot}</g>`;
}

function parseTemplate(template) {
  const palette = TEMPLATE_STYLES[template.style] || TEMPLATE_STYLES.elegant;
  const category = TEMPLATE_CATEGORIES[template.categorySlug];
  const dark =
    luminance(palette.background) < 0.34 ||
    ['luxury', 'prestige', 'concert', 'night', 'business'].includes(template.style);
  const ink = dark ? '#FFFFFF' : palette.textColor;
  const muted = dark ? 'rgba(255,255,255,0.72)' : rgba(palette.secondaryColor, 0.72);
  const line = dark ? 'rgba(255,255,255,0.22)' : rgba(palette.primaryColor, 0.28);
  const paper = dark ? rgba(palette.background, 0.72) : rgba('#FFFFFF', 0.76);
  const headingFont = fontFamily(palette.fontHeading);
  const bodyFont = fontFamily(palette.fontBody);
  return {
    ...template,
    palette,
    category,
    dark,
    ink,
    muted,
    line,
    paper,
    headingFont,
    bodyFont,
    titleSize: fitSize(category.title, 610, template.isPremium ? 66 : 62, 34),
    labelSize: fitSize(category.label.toUpperCase(), 430, 15, 9),
  };
}

function ringsArt(p, premium) {
  const gold = p.primaryColor;
  const accent = p.accentColor;
  const extra = premium
    ? `${sparkle(-164, -74, 13, accent)}${sparkle(164, -74, 13, accent)}${flower(-126, 94, 22, accent, gold, 0.7)}${flower(126, 94, 22, accent, gold, 0.7)}`
    : `${sparkle(-148, -86, 8, accent, 0.7)}${sparkle(148, -86, 8, accent, 0.7)}`;
  return `
    <g fill="none" stroke="${gold}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M-104 62c-28-24-30-48-18-70" opacity=".42"/>
      <path d="M104 62c28-24 30-48 18-70" opacity=".42"/>
      <circle cx="-35" cy="19" r="56"/>
      <circle cx="35" cy="19" r="56"/>
      <path d="M-76 19c0 28 18 46 41 46M76 19c0 28-18 46-41 46" opacity=".35"/>
      <path d="M-170 24h52M118 24h52" opacity=".4"/>
    </g>
    <path d="M-35-40c-12-11-31-7-31 8 0 13 18 24 31 34 13-10 31-21 31-34 0-15-19-19-31-8z" fill="${accent}" opacity=".9"/>
    ${extra}
  `;
}

function birthdayArt(p, premium) {
  const accent = p.accentColor;
  const primary = p.primaryColor;
  const extra = premium
    ? `${sparkle(-166, -92, 12, accent)}${sparkle(158, -68, 10, accent)}${flower(-146, 88, 20, accent, primary, 0.7)}`
    : '';
  return `
    <g>
      <ellipse cx="0" cy="98" rx="144" ry="18" fill="${rgba(primary, 0.18)}"/>
      <ellipse cx="-96" cy="-72" rx="35" ry="45" fill="${accent}" opacity=".88"/>
      <ellipse cx="-26" cy="-98" rx="39" ry="49" fill="${primary}" opacity=".72"/>
      <ellipse cx="46" cy="-74" rx="33" ry="43" fill="${accent}" opacity=".95"/>
      <path d="M-96-27c-7 39-18 60-33 83M-26-49c-2 28-2 40 4 62M46-31c9 33 22 50 39 70" fill="none" stroke="${primary}" stroke-width="3" opacity=".55"/>
      <rect x="-91" y="8" width="182" height="78" rx="14" fill="${rgba(primary, 0.17)}" stroke="${primary}" stroke-width="4"/>
      <path d="M-91 31c22 15 45 20 91 20s69-5 91-20v-9c-30 13-58 17-91 17s-61-4-91-17z" fill="${accent}"/>
      <path d="M-91 51c22 15 45 20 91 20s69-5 91-20" fill="none" stroke="${primary}" stroke-width="3" opacity=".6"/>
      <rect x="-58" y="-34" width="11" height="46" rx="5" fill="${primary}"/>
      <rect x="-30" y="-44" width="11" height="56" rx="5" fill="${accent}"/>
      <rect x="-2" y="-34" width="11" height="46" rx="5" fill="${primary}"/>
      <rect x="26" y="-48" width="11" height="60" rx="5" fill="${accent}"/>
      <rect x="54" y="-34" width="11" height="46" rx="5" fill="${primary}"/>
      <path d="M-53-48c-9-11 4-19 0-31 12 12 14 21 0 31zM-25-58c-9-11 4-19 0-31 12 12 14 21 0 31zM31-62c-9-11 4-19 0-31 12 12 14 21 0 31z" fill="${accent}"/>
      <path d="M-127-55c-16 12-16 28-2 40M127-55c16 12 16 28 2 40" fill="none" stroke="${primary}" stroke-width="3" opacity=".42"/>
    </g>
    ${extra}
  `;
}

function baptismArt(p, premium) {
  const primary = p.primaryColor;
  const accent = p.accentColor;
  const extra = premium
    ? `${sparkle(-142, -78, 11, accent)}${sparkle(142, -78, 11, accent)}${flower(-146, 78, 20, accent, primary, 0.7)}${flower(146, 78, 20, accent, primary, 0.7)}`
    : '';
  return `
    <g>
      <circle cx="0" cy="-10" r="111" fill="none" stroke="${primary}" stroke-width="2" opacity=".2"/>
      <path d="M0-112v68M-28-82h56" fill="none" stroke="${primary}" stroke-width="5" stroke-linecap="round"/>
      <rect x="-60" y="35" width="120" height="82" rx="10" fill="${rgba(primary, 0.12)}" stroke="${primary}" stroke-width="4"/>
      <path d="M-60 52c16 11 34 16 60 16s44-5 60-16" fill="none" stroke="${primary}" stroke-width="3" opacity=".6"/>
      <path d="M0-33c-12-14 5-25 0-40 15 15 18 26 0 40z" fill="${accent}"/>
      <path d="M0 18c-25 0-45 16-45 36h90c0-20-20-36-45-36z" fill="${rgba(accent, 0.55)}"/>
      <path d="M-150 82c30-22 60-22 90 0M60 82c30-22 60-22 90 0" fill="none" stroke="${primary}" stroke-width="3" opacity=".35"/>
      <path d="M-116 38c-9 11-9 21 0 31M116 38c9 11 9 21 0 31" fill="none" stroke="${accent}" stroke-width="3" opacity=".8"/>
    </g>
    ${extra}
  `;
}

function graduationArt(p, premium) {
  const primary = p.primaryColor;
  const accent = p.accentColor;
  const extra = premium
    ? `${sparkle(-152, -94, 12, accent)}${sparkle(156, -76, 10, accent)}${sparkle(-138, 78, 8, accent, 0.75)}`
    : '';
  return `
    <g>
      <path d="M-114-22 0-72l114 50L0 28z" fill="${rgba(primary, 0.16)}" stroke="${primary}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M-54 12v42c0 22 108 22 108 0V12" fill="none" stroke="${primary}" stroke-width="4"/>
      <path d="M95 2v78" fill="none" stroke="${primary}" stroke-width="4" stroke-linecap="round"/>
      <circle cx="95" cy="86" r="9" fill="${accent}"/>
      <path d="M0-72 0-28" fill="none" stroke="${primary}" stroke-width="3" opacity=".35"/>
      <rect x="-78" y="76" width="156" height="42" rx="8" fill="${rgba(accent, 0.5)}" stroke="${primary}" stroke-width="3"/>
      <path d="M-52 88h104M-30 100h60" stroke="${primary}" stroke-width="3" opacity=".55"/>
      <path d="M-150 88c24-16 48-16 72 0M78 88c24-16 48-16 72 0" fill="none" stroke="${primary}" stroke-width="3" opacity=".3"/>
    </g>
    ${extra}
  `;
}

function engagementArt(p, premium) {
  const primary = p.primaryColor;
  const accent = p.accentColor;
  const extra = premium
    ? `${sparkle(-150, -90, 12, accent)}${sparkle(150, -90, 12, accent)}${flower(-136, 82, 21, accent, primary, 0.75)}${flower(136, 82, 21, accent, primary, 0.75)}`
    : '';
  return `
    <g>
      <circle cx="0" cy="12" r="82" fill="none" stroke="${primary}" stroke-width="5"/>
      <circle cx="0" cy="12" r="66" fill="none" stroke="${primary}" stroke-width="1.5" opacity=".35"/>
      <path d="M0-94 54-38 0 54-54-38z" fill="${rgba(accent, 0.45)}" stroke="${primary}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M-54-38H54M0-94l22 56L0 54-22-38z" fill="none" stroke="${primary}" stroke-width="2.5" opacity=".7"/>
      <path d="M-18-66 0-94l18 28" fill="none" stroke="${accent}" stroke-width="4"/>
      <path d="M-118 86c20-25 46-32 72-22M118 86c-20-25-46-32-72-22" fill="none" stroke="${primary}" stroke-width="3" opacity=".38"/>
    </g>
    ${extra}
  `;
}

function babyArt(p, premium) {
  const primary = p.primaryColor;
  const accent = p.accentColor;
  const extra = premium
    ? `${sparkle(-150, -86, 12, accent)}${sparkle(152, -72, 10, accent)}${flower(-138, 82, 20, accent, primary, 0.7)}`
    : '';
  return `
    <g>
      <path d="M-126-42c18-24 52-24 71-4 20-22 58-16 71 8 16-3 29 6 33 20H-147c3-13 10-21 21-24z" fill="${rgba(accent, 0.65)}"/>
      <path d="M-91 34h182l-20 62h-142z" fill="${rgba(primary, 0.14)}" stroke="${primary}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M-91 34c22-31 52-40 91-40s69 9 91 40" fill="none" stroke="${primary}" stroke-width="4"/>
      <path d="M91 26c26 2 39 16 36 38" fill="none" stroke="${primary}" stroke-width="4"/>
      <circle cx="-48" cy="100" r="19" fill="none" stroke="${primary}" stroke-width="4"/>
      <circle cx="48" cy="100" r="19" fill="none" stroke="${primary}" stroke-width="4"/>
      <path d="M-91 58h182M-44 34v20M44 34v20" fill="none" stroke="${primary}" stroke-width="2.5" opacity=".55"/>
      <path d="M0-42c-12-12 3-22 0-34 12 12 14 22 0 34z" fill="${accent}"/>
      <path d="M-150-84c-14 10-14 24 0 34M150-84c14 10 14 24 0 34" fill="none" stroke="${primary}" stroke-width="3" opacity=".35"/>
    </g>
    ${extra}
  `;
}

function partyArt(p, premium) {
  const primary = p.primaryColor;
  const accent = p.accentColor;
  const extra = premium
    ? `${sparkle(-166, -92, 13, accent)}${sparkle(154, -80, 11, accent)}${sparkle(132, 82, 9, accent, 0.7)}`
    : '';
  return `
    <g>
      <circle cx="0" cy="-28" r="64" fill="${rgba(primary, 0.16)}" stroke="${primary}" stroke-width="4"/>
      <path d="M-64-28h128M0-92v128M-45-73l90 90M45-73l-90 90" fill="none" stroke="${primary}" stroke-width="2.5" opacity=".5"/>
      <path d="M0-104v-26M-104-28h-28M104-28h28M-72-76l-20-20M72-76l20-20" fill="none" stroke="${accent}" stroke-width="4" stroke-linecap="round"/>
      <path d="M-110 76c18-35 45-50 80-50s62 15 80 50" fill="none" stroke="${primary}" stroke-width="4"/>
      <circle cx="-74" cy="48" r="6" fill="${accent}"/>
      <circle cx="74" cy="48" r="6" fill="${accent}"/>
      <path d="M-28 96V62c0-14 12-22 28-22s28 8 28 22v34" fill="none" stroke="${primary}" stroke-width="4"/>
      <path d="M-122 8c14 18 14 34 0 52M122 8c-14 18-14 34 0 52" fill="none" stroke="${accent}" stroke-width="3" opacity=".7"/>
    </g>
    ${extra}
  `;
}

function inaugurationArt(p, premium) {
  const primary = p.primaryColor;
  const accent = p.accentColor;
  const extra = premium
    ? `${sparkle(-154, -84, 12, accent)}${sparkle(154, -84, 12, accent)}${sparkle(-132, 78, 8, accent, 0.7)}${sparkle(132, 78, 8, accent, 0.7)}`
    : '';
  return `
    <g>
      <rect x="-106" y="-24" width="212" height="108" fill="${rgba(primary, 0.1)}" stroke="${primary}" stroke-width="4"/>
      <rect x="-62" y="-66" width="124" height="42" fill="${rgba(primary, 0.14)}" stroke="${primary}" stroke-width="4"/>
      <path d="M-106 84h212M-160 98h320" fill="none" stroke="${primary}" stroke-width="3" opacity=".45"/>
      <path d="M-62-24v108M-21-24v108M21-24v108M62-24v108M-106 16h212M-106 56h212" fill="none" stroke="${primary}" stroke-width="1.5" opacity=".32"/>
      <path d="M-134 106c34-18 66-18 98 0M36 106c32-18 64-18 98 0" fill="none" stroke="${accent}" stroke-width="4"/>
      <path d="M-18-106h36v26h-36z" fill="${accent}"/>
      <path d="M-98-108c18 10 32 10 50 0M48-108c18 10 32 10 50 0" fill="none" stroke="${accent}" stroke-width="3" opacity=".8"/>
    </g>
    ${extra}
  `;
}

function businessArt(p, premium) {
  const primary = p.primaryColor;
  const accent = p.accentColor;
  const extra = premium
    ? `${sparkle(-154, -92, 12, accent)}${sparkle(154, -76, 10, accent)}${sparkle(-130, 76, 8, accent, 0.7)}`
    : '';
  return `
    <g>
      <rect x="-103" y="-22" width="206" height="112" rx="12" fill="${rgba(primary, 0.12)}" stroke="${primary}" stroke-width="4"/>
      <path d="M-39-22v-26h78v26M-103 26h206" fill="none" stroke="${primary}" stroke-width="4"/>
      <circle cx="0" cy="26" r="10" fill="${accent}"/>
      <path d="M-72 80h144" stroke="${primary}" stroke-width="3" opacity=".5"/>
      <g fill="none" stroke="${primary}" stroke-width="3">
        <circle cx="-84" cy="-78" r="17"/>
        <circle cx="0" cy="-96" r="17"/>
        <circle cx="84" cy="-78" r="17"/>
        <path d="M-70-64 14-82M70-64-14-82M-84-61v27M0-79v24M84-61v27" opacity=".55"/>
      </g>
      <path d="M-140 78c20-18 40-18 60 0M80 78c20-18 40-18 60 0" fill="none" stroke="${accent}" stroke-width="3" opacity=".55"/>
    </g>
    ${extra}
  `;
}

function doveArt(p, premium) {
  const primary = p.primaryColor;
  const accent = p.accentColor;
  const extra = premium
    ? `${sparkle(-156, -90, 11, accent, 0.8)}${sparkle(156, -82, 9, accent, 0.7)}${flower(-142, 82, 20, accent, primary, 0.58)}${flower(142, 82, 20, accent, primary, 0.58)}`
    : '';
  return `
    <g>
      <path d="M-112 16c34-42 79-52 110-42-12-27 8-52 34-62 15 29 15 52 5 72 29 2 53 17 72 42-36-8-63 0-87 19-27 22-66 24-100 7 22-12 32-27 36-42-22 10-44 12-70 6z" fill="${rgba(accent, 0.22)}" stroke="${primary}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M30-60c22-21 51-27 80-17" fill="none" stroke="${primary}" stroke-width="3" opacity=".5"/>
      <path d="M-34 16c18 12 36 17 56 14" fill="none" stroke="${primary}" stroke-width="3" opacity=".5"/>
      <path d="M-146 80c37 25 86 31 133 20" fill="none" stroke="${primary}" stroke-width="3" opacity=".45"/>
      <path d="M-146 80c18-12 36-12 54 0" fill="none" stroke="${accent}" stroke-width="4"/>
      <path d="M-126 98c14-8 28-8 42 0M112 80c18-12 36-12 54 0" fill="none" stroke="${accent}" stroke-width="3" opacity=".7"/>
    </g>
    ${extra}
  `;
}

function categoryArt(kind, palette, premium) {
  const arts = {
    rings: ringsArt,
    balloons: birthdayArt,
    candle: baptismArt,
    cap: graduationArt,
    diamond: engagementArt,
    carriage: babyArt,
    disco: partyArt,
    building: inaugurationArt,
    briefcase: businessArt,
    dove: doveArt,
  };
  const render = arts[kind] || ringsArt;
  return render(palette, premium);
}

function backgroundDefs(p, dark, variant) {
  const vibrant = dark ? p.accentColor : p.primaryColor;
  return `
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${p.background}"/>
        <stop offset="1" stop-color="${rgba(vibrant, dark ? 0.28 : 0.16)}"/>
      </linearGradient>
      <linearGradient id="band" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="${p.secondaryColor}"/>
        <stop offset="1" stop-color="${rgba(p.primaryColor, 0.72)}"/>
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="50%" r="50%">
        <stop offset="0" stop-color="${rgba(p.accentColor, dark ? 0.3 : 0.45)}"/>
        <stop offset="1" stop-color="${rgba(p.accentColor, 0)}"/>
      </radialGradient>
      <pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="1.3" fill="${rgbSafe(p.primaryColor)}" opacity="${dark ? 0.2 : 0.13}"/>
      </pattern>
      <pattern id="grid" width="44" height="44" patternUnits="userSpaceOnUse">
        <path d="M44 0H0V44" fill="none" stroke="${p.primaryColor}" stroke-width="1" opacity="${dark ? 0.13 : 0.08}"/>
      </pattern>
      <pattern id="confetti" width="58" height="58" patternUnits="userSpaceOnUse">
        <path d="M10 11l8 5M42 16v10M20 45l7-7" stroke="${p.primaryColor}" stroke-width="2.5" stroke-linecap="round" opacity="${dark ? 0.24 : 0.16}"/>
        <circle cx="48" cy="46" r="2.4" fill="${p.accentColor}" opacity=".35"/>
      </pattern>
      <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="0" dy="10" stdDeviation="18" flood-color="${p.secondaryColor}" flood-opacity="${dark ? 0.34 : 0.14}"/>
      </filter>
      ${variant === 4 ? `<clipPath id="card"><rect x="48" y="64" width="704" height="992" rx="42"/></clipPath>` : ''}
    </defs>
  `;
}

function rgbSafe(hex) {
  return hex;
}

function textureOverlay(variant, p, dark) {
  if (variant === 1) {
    return `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#grid)" opacity=".6"/>`;
  }
  if (variant === 4) {
    return `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#confetti)" opacity=".85"/>`;
  }
  if (variant === 2) {
    return `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#grid)" opacity=".7"/>`;
  }
  return `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#dots)" opacity=".75"/>`;
}

function brandFooter(p, dark, x = 400, y = 1066, centered = true) {
  const anchor = centered ? 'middle' : 'start';
  return `
    <text x="${x}" y="${y - 24}" text-anchor="${anchor}" font-family="${MONO}" font-size="11" letter-spacing="4" fill="${dark ? p.accentColor : p.primaryColor}" opacity=".9">MON CELEBRA</text>
    <text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${SANS}" font-size="10" letter-spacing="1.4" fill="${dark ? 'rgba(255,255,255,0.5)' : rgba(p.textColor, 0.5)}">Chaque moment mérite d'être célébré</text>
  `;
}

function premiumBadge(p, dark) {
  return `
    <g transform="translate(688 90)">
      <circle r="35" fill="${dark ? 'rgba(0,0,0,0.24)' : 'rgba(255,255,255,0.68)'}" stroke="${p.accentColor}" stroke-width="1.5"/>
      <path d="M0-15 4-5l10 0-8 6 3 10-9-6-9 6 3-10-8-6 10 0z" fill="${p.accentColor}"/>
      <text y="19" text-anchor="middle" font-family="${SANS}" font-size="7" font-weight="700" letter-spacing="1" fill="${p.accentColor}">PREMIUM</text>
    </g>
  `;
}

function layoutClassic(t) {
  const { palette: p, category, dark, ink, muted, line, paper, headingFont, bodyFont, titleSize, labelSize } = t;
  const lines = titleLines(category.title);
  const titleY = lines.length > 1 ? 462 : 488;
  const lineHeight = Math.round(titleSize * 0.96);
  const subtitleY = titleY + lines.length * lineHeight + 12;
  return `
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#bg)"/>
    ${textureOverlay(0, p, dark)}
    <circle cx="86" cy="108" r="185" fill="${p.primaryColor}" opacity="${dark ? 0.12 : 0.06}"/>
    <circle cx="724" cy="1026" r="235" fill="${p.accentColor}" opacity="${dark ? 0.17 : 0.15}"/>
    <rect x="27" y="27" width="746" height="1066" fill="none" stroke="${p.primaryColor}" stroke-width="${t.isPremium ? 5 : 3}"/>
    <rect x="45" y="45" width="710" height="1030" fill="none" stroke="${p.primaryColor}" stroke-width="1" opacity=".55"/>
    <path d="M45 45h710M45 1075h710" stroke="${p.accentColor}" stroke-width="5" opacity=".8"/>
    <rect x="64" y="64" width="672" height="992" fill="${paper}" stroke="${line}"/>
    <g transform="translate(76 76)">${flower(0, 0, 19, p.accentColor, p.primaryColor, 0.65)}</g>
    <g transform="translate(724 76) rotate(90)">${flower(0, 0, 19, p.accentColor, p.primaryColor, 0.65)}</g>
    <text x="400" y="112" text-anchor="middle" font-family="${SANS}" font-size="${labelSize}" font-weight="700" letter-spacing="5" fill="${p.primaryColor}">${escapeXml(category.label.toUpperCase())}</text>
    <path d="M246 130h308" stroke="${line}"/>
    <g transform="translate(400 254) scale(${t.isPremium ? 0.9 : 0.82})">${categoryArt(category.motif, p, t.isPremium)}</g>
    ${centeredLines(lines, 400, titleY, titleSize, lineHeight, `font-family="${headingFont}" font-weight="700" fill="${ink}"`)}
    <text x="400" y="${subtitleY}" text-anchor="middle" font-family="${bodyFont}" font-size="${fitSize(category.subtitle, 590, 21, 15)}" fill="${muted}">${escapeXml(category.subtitle)}</text>
    <g transform="translate(400 ${subtitleY + 42})">
      <path d="M-154 0h122M32 0h122" stroke="${p.primaryColor}" stroke-width="1.3" opacity=".65"/>
      ${diamond(0, 0, 6, p.primaryColor)}
    </g>
    <text x="400" y="${subtitleY + 86}" text-anchor="middle" font-family="${headingFont}" font-style="italic" font-size="26" fill="${p.primaryColor}">${escapeXml(t.name)}</text>
    <g transform="translate(400 772)" filter="url(#shadow)">
      <rect x="-234" y="-54" width="468" height="108" rx="54" fill="${dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.72)'}" stroke="${line}"/>
      <text y="-11" text-anchor="middle" font-family="${SANS}" font-size="10" font-weight="700" letter-spacing="2.5" fill="${p.primaryColor}">DATE</text>
      <text y="21" text-anchor="middle" font-family="${headingFont}" font-size="22" fill="${ink}">${escapeXml(category.date)}</text>
    </g>
    <text x="400" y="884" text-anchor="middle" font-family="${SANS}" font-size="10" font-weight="700" letter-spacing="2.5" fill="${p.primaryColor}">LIEU</text>
    <text x="400" y="916" text-anchor="middle" font-family="${bodyFont}" font-size="20" fill="${muted}">${escapeXml(category.place)}</text>
    ${brandFooter(p, dark, 400, 1030, true)}
    ${t.isPremium ? premiumBadge(p, dark) : ''}
  `;
}

function layoutEditorial(t) {
  const { palette: p, category, dark, ink, muted, line, paper, headingFont, bodyFont, titleSize, labelSize } = t;
  const lines = titleLines(category.title);
  const startY = 252;
  const size = Math.min(titleSize, 58);
  const lineHeight = Math.round(size * 0.94);
  const subtitleY = startY + lines.length * lineHeight + 10;
  return `
    <rect width="${WIDTH}" height="${HEIGHT}" fill="${p.background}"/>
    ${textureOverlay(1, p, dark)}
    <rect x="0" y="0" width="274" height="${HEIGHT}" fill="url(#band)"/>
    <rect x="274" y="0" width="526" height="${HEIGHT}" fill="${dark ? rgba(p.background, 0.9) : rgba('#FFFFFF', 0.18)}"/>
    <path d="M292 0v1120" stroke="${p.primaryColor}" stroke-width="1.5" opacity=".55"/>
    <circle cx="137" cy="404" r="112" fill="${dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.42)'}" stroke="${rgba('#FFFFFF', 0.28)}"/>
    <g transform="translate(137 404) scale(.58)">${categoryArt(category.motif, p, t.isPremium)}</g>
    <g transform="rotate(-90 74 900)">
      <text x="74" y="900" font-family="${SANS}" font-size="11" font-weight="700" letter-spacing="5" fill="${rgba('#FFFFFF', 0.82)}">${escapeXml(category.label.toUpperCase())}</text>
    </g>
    <g transform="translate(40 94)">${diamond(0, 0, 8, p.accentColor)}</g>
    <g transform="translate(207 94)">${diamond(0, 0, 8, p.accentColor)}</g>
    <path d="M56 94h137" stroke="${rgba('#FFFFFF', 0.45)}"/>
    <text x="326" y="112" font-family="${SANS}" font-size="${labelSize}" font-weight="700" letter-spacing="4" fill="${p.primaryColor}">${escapeXml(category.label.toUpperCase())}</text>
    ${multiline(lines, 326, startY, size, lineHeight, `font-family="${headingFont}" font-weight="700" fill="${ink}"`)}
    <text x="326" y="${subtitleY}" font-family="${bodyFont}" font-size="${fitSize(category.subtitle, 390, 20, 14)}" fill="${muted}">${escapeXml(category.subtitle)}</text>
    <path d="M326 ${subtitleY + 35}h355" stroke="${p.primaryColor}" stroke-width="3"/>
    <path d="M326 ${subtitleY + 35}h122" stroke="${p.accentColor}" stroke-width="6"/>
    <text x="326" y="${subtitleY + 92}" font-family="${headingFont}" font-style="italic" font-size="29" fill="${p.primaryColor}">${escapeXml(t.name)}</text>
    <g transform="translate(326 704)">
      <rect width="372" height="124" rx="4" fill="${paper}" stroke="${line}"/>
      <text x="26" y="37" font-family="${SANS}" font-size="10" font-weight="700" letter-spacing="2.5" fill="${p.primaryColor}">DATE</text>
      <text x="26" y="70" font-family="${headingFont}" font-size="22" fill="${ink}">${escapeXml(category.date)}</text>
      <path d="M26 88h320" stroke="${line}"/>
      <text x="26" y="111" font-family="${bodyFont}" font-size="14" fill="${muted}">${escapeXml(category.place)}</text>
    </g>
    <g transform="translate(326 862)">
      <text font-family="${SANS}" font-size="9" font-weight="700" letter-spacing="2" fill="${p.primaryColor}">LIEU</text>
      <text y="28" font-family="${bodyFont}" font-size="18" fill="${muted}">${escapeXml(category.place)}</text>
    </g>
    <path d="M326 946h360" stroke="${line}"/>
    <text x="326" y="998" font-family="${MONO}" font-size="11" letter-spacing="4" fill="${p.primaryColor}">MON CELEBRA</text>
    <text x="326" y="1022" font-family="${SANS}" font-size="10" fill="${muted}">Chaque moment mérite d'être célébré</text>
    <circle cx="137" cy="1006" r="24" fill="none" stroke="${rgba('#FFFFFF', 0.3)}"/>
    <text x="137" y="1010" text-anchor="middle" font-family="${MONO}" font-size="10" letter-spacing="2" fill="${rgba('#FFFFFF', 0.8)}">${String(t.order).padStart(2, '0')}</text>
    ${t.isPremium ? premiumBadge(p, dark) : ''}
  `;
}

function layoutModern(t) {
  const { palette: p, category, dark, ink, muted, line, paper, headingFont, bodyFont, titleSize, labelSize } = t;
  const lines = titleLines(category.title);
  const size = Math.min(titleSize, 60);
  const lineHeight = Math.round(size * 0.92);
  return `
    <rect width="${WIDTH}" height="${HEIGHT}" fill="${p.background}"/>
    <rect width="${WIDTH}" height="620" fill="url(#band)"/>
    ${textureOverlay(2, p, dark)}
    <circle cx="650" cy="170" r="238" fill="${rgba(p.accentColor, 0.18)}"/>
    <circle cx="650" cy="170" r="177" fill="${rgba('#FFFFFF', 0.08)}" stroke="${rgba('#FFFFFF', 0.26)}"/>
    <g transform="translate(640 214) scale(.72)">${categoryArt(category.motif, p, t.isPremium)}</g>
    <text x="64" y="104" font-family="${SANS}" font-size="${labelSize}" font-weight="700" letter-spacing="4" fill="${rgba('#FFFFFF', 0.82)}">${escapeXml(category.label.toUpperCase())}</text>
    <path d="M64 124h120" stroke="${p.accentColor}" stroke-width="5"/>
    ${multiline(lines, 64, 244, size, lineHeight, `font-family="${headingFont}" font-weight="700" fill="#FFFFFF"`)}
    <text x="64" y="${244 + lines.length * lineHeight + 18}" font-family="${bodyFont}" font-size="${fitSize(category.subtitle, 405, 20, 14)}" fill="${rgba('#FFFFFF', 0.78)}">${escapeXml(category.subtitle)}</text>
    <text x="64" y="${244 + lines.length * lineHeight + 72}" font-family="${headingFont}" font-style="italic" font-size="25" fill="${p.accentColor}">${escapeXml(t.name)}</text>
    <rect x="0" y="600" width="${WIDTH}" height="520" fill="${dark ? rgba(p.background, 0.94) : rgba('#FFFFFF', 0.86)}"/>
    <text x="64" y="680" font-family="${SANS}" font-size="11" font-weight="700" letter-spacing="3" fill="${p.primaryColor}">QUAND &amp; OÙ</text>
    <rect x="64" y="712" width="322" height="132" rx="16" fill="${paper}" stroke="${line}"/>
    <text x="88" y="748" font-family="${SANS}" font-size="10" font-weight="700" letter-spacing="2.5" fill="${p.primaryColor}">DATE</text>
    <text x="88" y="782" font-family="${headingFont}" font-size="22" fill="${ink}">${escapeXml(category.date)}</text>
    <text x="88" y="817" font-family="${bodyFont}" font-size="13" fill="${muted}">Ajoutez à votre agenda</text>
    <rect x="410" y="712" width="326" height="132" rx="16" fill="${paper}" stroke="${line}"/>
    <text x="434" y="748" font-family="${SANS}" font-size="10" font-weight="700" letter-spacing="2.5" fill="${p.primaryColor}">LIEU</text>
    <text x="434" y="782" font-family="${headingFont}" font-size="20" fill="${ink}">${escapeXml(category.place.split(',')[0])}</text>
    <text x="434" y="817" font-family="${bodyFont}" font-size="13" fill="${muted}">${escapeXml(category.place.split(',').slice(1).join(',').trim() || 'Dakar')}</text>
    <path d="M64 892h672" stroke="${line}"/>
    <text x="64" y="952" font-family="${MONO}" font-size="11" letter-spacing="4" fill="${p.primaryColor}">MON CELEBRA</text>
    <text x="64" y="978" font-family="${bodyFont}" font-size="13" fill="${muted}">Chaque moment mérite d'être célébré</text>
    <g transform="translate(694 948)">${diamond(0, 0, 12, p.primaryColor, 0.4)}${diamond(0, 0, 5, p.accentColor)}</g>
    <text x="744" y="1030" text-anchor="end" font-family="${MONO}" font-size="10" letter-spacing="2" fill="${muted}">${String(t.order).padStart(2, '0')} / 05</text>
    ${t.isPremium ? premiumBadge(p, dark) : ''}
  `;
}

function layoutLuxury(t) {
  const { palette: p, category, dark, ink, muted, line, paper, headingFont, bodyFont, titleSize, labelSize } = t;
  const lines = titleLines(category.title);
  const size = Math.min(titleSize, 58);
  const lineHeight = Math.round(size * 0.98);
  const titleY = lines.length > 1 ? 482 : 508;
  return `
    <rect width="${WIDTH}" height="${HEIGHT}" fill="${p.secondaryColor}"/>
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#bg)"/>
    <circle cx="400" cy="340" r="410" fill="url(#glow)" opacity=".85"/>
    ${textureOverlay(3, p, true)}
    <g opacity=".13" transform="translate(400 280) scale(1.42)">${categoryArt(category.motif, p, false)}</g>
    <rect x="25" y="25" width="750" height="1070" fill="none" stroke="${p.primaryColor}" stroke-width="${t.isPremium ? 5 : 3}"/>
    <rect x="44" y="44" width="712" height="1032" fill="none" stroke="${p.accentColor}" stroke-width="1" opacity=".65"/>
    <path d="M44 44h110M44 44v110M756 44H646M756 44v110M44 1076h110M44 1076v-110M756 1076H646M756 1076v-110" fill="none" stroke="${p.accentColor}" stroke-width="5"/>
    <text x="400" y="102" text-anchor="middle" font-family="${SANS}" font-size="${labelSize}" font-weight="700" letter-spacing="5" fill="${p.accentColor}">${escapeXml(category.label.toUpperCase())}</text>
    <g transform="translate(400 126)">
      <path d="M-172 0h132M40 0h132" stroke="${p.accentColor}" stroke-width="1.2" opacity=".6"/>
      ${diamond(0, 0, 7, p.accentColor)}
      ${diamond(-194, 0, 3, p.accentColor, 0.6)}
      ${diamond(194, 0, 3, p.accentColor, 0.6)}
    </g>
    <g transform="translate(400 276) scale(.88)">${categoryArt(category.motif, p, t.isPremium)}</g>
    ${centeredLines(lines, 400, titleY, size, lineHeight, `font-family="${headingFont}" font-weight="700" fill="${ink}" letter-spacing=".5"`)}
    <text x="400" y="${titleY + lines.length * lineHeight + 12}" text-anchor="middle" font-family="${bodyFont}" font-size="${fitSize(category.subtitle, 570, 20, 14)}" fill="${muted}">${escapeXml(category.subtitle)}</text>
    <text x="400" y="${titleY + lines.length * lineHeight + 70}" text-anchor="middle" font-family="${headingFont}" font-style="italic" font-size="28" fill="${p.accentColor}">${escapeXml(t.name)}</text>
    <g transform="translate(400 764)">
      <rect x="-250" y="-58" width="500" height="116" rx="3" fill="${rgba('#000000', 0.16)}" stroke="${rgba(p.accentColor, 0.5)}"/>
      <text y="-14" text-anchor="middle" font-family="${SANS}" font-size="10" font-weight="700" letter-spacing="3" fill="${p.accentColor}">DATE</text>
      <text y="20" text-anchor="middle" font-family="${headingFont}" font-size="23" fill="${ink}">${escapeXml(category.date)}</text>
    </g>
    <text x="400" y="870" text-anchor="middle" font-family="${SANS}" font-size="10" font-weight="700" letter-spacing="3" fill="${p.accentColor}">LIEU</text>
    <text x="400" y="902" text-anchor="middle" font-family="${bodyFont}" font-size="20" fill="${muted}">${escapeXml(category.place)}</text>
    <path d="M212 962h376" stroke="${rgba(p.accentColor, 0.42)}"/>
    <text x="400" y="1014" text-anchor="middle" font-family="${MONO}" font-size="12" letter-spacing="5" fill="${p.accentColor}">MON CELEBRA</text>
    <text x="400" y="1042" text-anchor="middle" font-family="${SANS}" font-size="10" letter-spacing="1.8" fill="${muted}">Chaque moment mérite d'être célébré</text>
    ${t.isPremium ? premiumBadge(p, true) : ''}
  `;
}

function layoutPlayful(t) {
  const { palette: p, category, dark, ink, muted, headingFont, bodyFont, titleSize, labelSize } = t;
  const lines = titleLines(category.title);
  const size = Math.min(titleSize, 54);
  const lineHeight = Math.round(size * 0.98);
  const titleY = 590;
  const cardInk = luminance(p.textColor) > 0.62 ? p.secondaryColor : p.textColor;
  return `
    <rect width="${WIDTH}" height="${HEIGHT}" fill="${p.background}"/>
    ${textureOverlay(4, p, dark)}
    <path d="M-60 0h430L220 156H-60z" fill="${p.primaryColor}" opacity=".16"/>
    <path d="M800 760v360H390l410-410z" fill="${p.accentColor}" opacity=".3"/>
    <circle cx="92" cy="998" r="112" fill="${p.primaryColor}" opacity=".1"/>
    <circle cx="720" cy="172" r="98" fill="${p.accentColor}" opacity=".25"/>
    <g clip-path="url(#card)" filter="url(#shadow)">
      <rect x="48" y="64" width="704" height="992" rx="42" fill="${rgba('#FFFFFF', dark ? 0.94 : 0.84)}"/>
      <path d="M48 330c132-95 274-95 354-38 84 60 206 68 350 4v-232H48z" fill="url(#band)"/>
      <circle cx="608" cy="198" r="116" fill="${rgba('#FFFFFF', 0.12)}" stroke="${rgba('#FFFFFF', 0.3)}"/>
      <g transform="translate(400 244) scale(.72)">${categoryArt(category.motif, p, t.isPremium)}</g>
      <text x="400" y="430" text-anchor="middle" font-family="${SANS}" font-size="${labelSize}" font-weight="700" letter-spacing="4" fill="${p.primaryColor}">${escapeXml(category.label.toUpperCase())}</text>
      ${centeredLines(lines, 400, titleY, size, lineHeight, `font-family="${headingFont}" font-weight="700" fill="${cardInk}"`)}
      <text x="400" y="${titleY + lines.length * lineHeight + 14}" text-anchor="middle" font-family="${bodyFont}" font-size="${fitSize(category.subtitle, 530, 19, 14)}" fill="${rgba(cardInk, 0.66)}">${escapeXml(category.subtitle)}</text>
      <text x="400" y="${titleY + lines.length * lineHeight + 66}" text-anchor="middle" font-family="${headingFont}" font-style="italic" font-size="25" fill="${p.primaryColor}">${escapeXml(t.name)}</text>
      <path d="M148 792h504" stroke="${p.primaryColor}" stroke-width="2" stroke-dasharray="3 9" opacity=".45"/>
      <rect x="48" y="814" width="704" height="242" fill="${p.secondaryColor}"/>
      <text x="400" y="874" text-anchor="middle" font-family="${SANS}" font-size="10" font-weight="700" letter-spacing="3" fill="${p.accentColor}">DATE</text>
      <text x="400" y="908" text-anchor="middle" font-family="${headingFont}" font-size="23" fill="#FFFFFF">${escapeXml(category.date)}</text>
      <text x="400" y="956" text-anchor="middle" font-family="${SANS}" font-size="10" font-weight="700" letter-spacing="3" fill="${p.accentColor}">LIEU</text>
      <text x="400" y="988" text-anchor="middle" font-family="${bodyFont}" font-size="19" fill="${rgba('#FFFFFF', 0.84)}">${escapeXml(category.place)}</text>
      <text x="400" y="1036" text-anchor="middle" font-family="${MONO}" font-size="10" letter-spacing="4" fill="${rgba('#FFFFFF', 0.54)}">MON CELEBRA</text>
    </g>
    <g transform="translate(78 86)">${diamond(0, 0, 13, p.primaryColor)}${diamond(0, 0, 5, p.accentColor)}</g>
    <g transform="translate(722 1046)">${diamond(0, 0, 13, p.primaryColor)}${diamond(0, 0, 5, p.accentColor)}</g>
    ${sparkle(726, 292, 16, p.primaryColor, 0.55)}
    ${sparkle(76, 720, 12, p.primaryColor, 0.5)}
    ${t.isPremium ? premiumBadge(p, false) : ''}
  `;
}

const LAYOUTS = [layoutClassic, layoutEditorial, layoutModern, layoutLuxury, layoutPlayful];

function renderPoster(template) {
  const parsed = parseTemplate(template);
  const categoryIndex = TEMPLATE_CATEGORY_SLUGS.indexOf(template.categorySlug);
  const variant = (template.order - 1 + categoryIndex) % LAYOUTS.length;
  const { palette: p, dark } = parsed;
  const art = LAYOUTS[variant](parsed);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${escapeXml(`${parsed.category.label} - ${template.name}`)}">
  <title>${escapeXml(`${parsed.category.label} - ${template.name}`)}</title>
  ${backgroundDefs(p, dark, variant)}
  ${art}
</svg>
`;
}

await fs.mkdir(outDir, { recursive: true });

const hashes = new Map();
for (const template of TEMPLATE_CATALOG) {
  const filename = `${template.componentKey}.svg`;
  const content = renderPoster(template).replace(/[ \t]+$/gm, '');
  const digest = (await import('node:crypto'))
    .createHash('sha256')
    .update(content)
    .digest('hex');
  if (hashes.has(digest)) {
    throw new Error(`Apercu duplique: ${template.componentKey} et ${hashes.get(digest)}`);
  }
  hashes.set(digest, template.componentKey);
  await fs.writeFile(path.join(outDir, filename), content, 'utf8');
}

console.log(`${TEMPLATE_CATALOG.length} apercus generes dans ${path.relative(process.cwd(), outDir)}`);

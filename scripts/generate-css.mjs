/**
 * generate-css.mjs
 *
 * Stage 2 of the token pipeline.
 * Reads dev-tokens.json and writes design-token.css with:
 *   - :root          → light mode semantic color vars
 *   - [data-theme="dark"] → dark mode overrides (only tokens that differ)
 *   - Full primitive palette as CSS vars
 *   - Font, radius, spacing, opacity vars
 *
 * Input:  dev-tokens.json
 * Output: design-token.css
 *
 * Usage:
 *   node generate-css.mjs
 *   node generate-css.mjs --input ./dev-tokens.json --output ./src/styles/design-token.css
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const args = process.argv.slice(2);
const getArg = (flag) => { const i = args.indexOf(flag); return i !== -1 ? args[i + 1] : null; };

const INPUT  = getArg('--input')  ?? path.join(__dirname, 'dev-tokens.json');
const OUTPUT = getArg('--output') ?? path.join(__dirname, 'design-token.css');

const tokens = JSON.parse(fs.readFileSync(INPUT, 'utf8'));

// ─── Hex → HSL conversion ─────────────────────────────────────────────────────
function hexToHsl(hex) {
  if (!hex || typeof hex !== 'string') return null;

  // Handle 8-char hex with alpha (e.g. #ffffff99)
  const hasAlpha = hex.length === 9;
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const a = hasAlpha ? parseInt(clean.slice(6, 8), 16) / 255 : null;

  if ([r, g, b].some(isNaN)) return null;

  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h, s, l = (max + min) / 2;

  if (max === min) {
    h = s = 0;
  } else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }

  const hDeg = Math.round(h * 360);
  const sPct = Math.round(s * 100);
  const lPct = Math.round(l * 100);

  return a !== null
    ? `${hDeg} ${sPct}% ${lPct}% / ${Math.round(a * 100)}%`
    : `${hDeg} ${sPct}% ${lPct}%`;
}

// ─── CSS var name builder ─────────────────────────────────────────────────────
function toVar(prefix, key) {
  return `--${prefix}-${key}`
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function formatTokenValue(value, type) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'string' && value.startsWith('#')) {
    return hexToHsl(value);
  }
  if (typeof value === 'number') {
    if (type === 'dimension') return `${value}px`;
    return String(value);
  }
  if (typeof value === 'string') {
    return value;
  }
  return String(value);
}

// ─── Section header ───────────────────────────────────────────────────────────
function section(title) {
  const line = '─'.repeat(56);
  return `\n  /* ${line} */\n  /* ${title.padEnd(54)} */\n  /* ${line} */\n`;
}

// ─── Build CSS output ─────────────────────────────────────────────────────────
function buildCSS(tokens) {
  const lightLines  = [];
  const darkLines   = [];
  const paletteLines = [];
  const componentLines = [];
  const componentDarkLines = [];

  // ── Semantic color vars (light + dark) ──
  lightLines.push(section('Semantic colors — light'));
  let prevGroup = '';

  for (const [key, val] of Object.entries(tokens.color.semantic)) {
    const { light, dark } = val;
    const hslLight = hexToHsl(light);
    const hslDark  = hexToHsl(dark);
    if (!hslLight) continue;

    // Group separator by token category
    const group = key.split('-')[0];
    if (group !== prevGroup) {
      lightLines.push(`\n  /* ${group} */`);
      prevGroup = group;
    }

    const varName = `--color-${key}`;
    const hexComment = `/* ${light} */`;
    lightLines.push(`  ${varName}: ${hslLight};`.padEnd(62) + hexComment);

    if (hslDark && hslDark !== hslLight) {
      const hexDarkComment = `/* ${dark} */`;
      darkLines.push(`  ${varName}: ${hslDark};`.padEnd(62) + hexDarkComment);
    }
  }

  // —— Component tokens: buttons ——
  const buttonTokens = tokens.component?.buttons ?? {};
  if (Object.keys(buttonTokens).length > 0) {
    componentLines.push(section('Component tokens — buttons'));
    for (const [key, token] of Object.entries(buttonTokens)) {
      const lightValue = formatTokenValue(token.light, token.type);
      const darkValue = formatTokenValue(token.dark, token.type);
      if (!lightValue) continue;

      const varName = `--component-${key}`;
      const lightComment = typeof token.light === 'string' ? `/* ${token.light} */` : '';
      componentLines.push(
        lightComment
          ? `  ${varName}: ${lightValue};`.padEnd(62) + lightComment
          : `  ${varName}: ${lightValue};`
      );

      if (darkValue && darkValue !== lightValue) {
        const darkComment = typeof token.dark === 'string' ? `/* ${token.dark} */` : '';
        componentDarkLines.push(
          darkComment
            ? `  ${varName}: ${darkValue};`.padEnd(62) + darkComment
            : `  ${varName}: ${darkValue};`
        );
      }
    }
  }

  // ── Color palette vars ──
  paletteLines.push(section('Color palette — primitives'));
  for (const [group, shades] of Object.entries(tokens.color.palette)) {
    paletteLines.push(`\n  /* ${group} */`);
    for (const [shade, hex] of Object.entries(shades)) {
      if (!hex || !hex.startsWith('#')) continue;
      const hsl = hexToHsl(hex);
      if (!hsl) continue;
      const varName = `--palette-${group}-${shade}`;
      paletteLines.push(`  ${varName}: ${hsl};`.padEnd(62) + `/* ${hex} */`);
    }
  }

  // ── Font vars ──
  const fontLines = [section('Font families')];
  for (const [key, val] of Object.entries(tokens.font.family)) {
    fontLines.push(`  --font-${key}: "${val}";`);
  }

  fontLines.push('\n  /* Font sizes */');
  for (const [key, val] of Object.entries(tokens.font.size)) {
    if (val) fontLines.push(`  --font-size-${key}: ${val}px;`);
  }

  fontLines.push('\n  /* Font weights */');
  for (const [key, val] of Object.entries(tokens.font.weight)) {
    if (val) fontLines.push(`  --font-weight-${key}: ${val};`);
  }

  fontLines.push('\n  /* Line heights */');
  for (const [key, val] of Object.entries(tokens.font.lineHeight)) {
    if (val) fontLines.push(`  --line-height-${key}: ${val};`);
  }

  fontLines.push('\n  /* Letter spacing */');
  for (const [key, val] of Object.entries(tokens.font.letterSpacing)) {
    if (val !== '' && val !== undefined) {
      fontLines.push(`  --letter-spacing-${key}: ${val}px;`);
    }
  }

  // ── Radius vars ──
  const radiusLines = [section('Border radius')];
  for (const [key, val] of Object.entries(tokens.radius)) {
    if (val !== '' && val !== undefined) {
      radiusLines.push(`  --radius-${key}: ${val}px;`);
    }
  }

  // ── Spacing vars ──
  const spacingLines = [section('Spacing')];
  for (const [key, val] of Object.entries(tokens.spacing)) {
    if (val !== '' && val !== undefined) {
      spacingLines.push(`  --${key}: ${val}px;`);
    }
  }

  // ── Opacity vars ──
  const opacityLines = [section('Opacity')];
  for (const [key, val] of Object.entries(tokens.opacity)) {
    if (val !== '' && val !== undefined) {
      opacityLines.push(`  --opacity-${key}: ${Number(val) / 100};`);
    }
  }

  // ── Assemble full CSS ──
  const meta = tokens._meta;
  const header = `/**
 * design-token.css
 *
 * AUTO-GENERATED — do not edit manually.
 * Source:    ${meta.source}
 * Generated: ${meta.generatedAt}
 * Version:   ${meta.version}
 *
 * Run:  node transform-tokens.mjs && node generate-css.mjs
 *
 * Usage in CSS/Tailwind:
 *   color: hsl(var(--color-text-n0-color-text-primary));
 *   background: hsl(var(--color-background-n0-color-bg-primary));
 */\n`;

  const rootBlock = `:root {\n${[
    ...lightLines,
    ...componentLines,
    ...paletteLines,
    ...fontLines,
    ...radiusLines,
    ...spacingLines,
    ...opacityLines,
  ].join('\n')}\n}\n`;

  const darkOverrideLines = [...darkLines, ...componentDarkLines];
  const darkBlock = darkOverrideLines.length > 0
    ? `\n[data-theme="dark"] {\n${section('Dark mode overrides — only tokens that differ')}${darkOverrideLines.join('\n')}\n}\n`
    : '';

  const tailwindHint = `
/**
 * Tailwind v4 — add to your CSS config:
 *
 * @theme {
 *   --color-bg-primary:        hsl(var(--color-background-n0-color-bg-primary));
 *   --color-bg-secondary:      hsl(var(--color-background-n0-color-bg-secondary));
 *   --color-text-primary:      hsl(var(--color-text-n0-color-text-primary));
 *   --color-text-secondary:    hsl(var(--color-text-n0-color-text-secondary));
 *   --color-text-tertiary:     hsl(var(--color-text-n0-color-text-tertiary));
 *   --color-text-disabled:     hsl(var(--color-text-n0-color-text-disabled));
 *   --color-border-primary:    hsl(var(--color-border-n0-color-borderprimary));
 *   --color-border-active:     hsl(var(--color-border-n0-color-borderprimary-active));
 *   --color-success:           hsl(var(--color-semantics-success-n0-color-success));
 *   --color-warning:           hsl(var(--color-semantics-warning-n0-color-warning));
 *   --color-error:             hsl(var(--color-semantics-error-n0-color-error));
 *   --color-active:            hsl(var(--color-states-active-n0-color-active));
 *   --font-sans:               var(--font-giest);
 *   --font-display:            var(--font-stackheadline);
 *   --font-mono:               var(--font-imBmono);
 *   --radius-md:               var(--radius-radius-md);
 * }
 *
 * globals.css shadcn bridge:
 *
 * @layer base {
 *   :root {
 *     --background:         hsl(var(--color-background-n0-color-bg-primary));
 *     --foreground:         hsl(var(--color-text-n0-color-text-primary));
 *     --muted:              hsl(var(--color-background-n0-color-bg-secondary));
 *     --muted-foreground:   hsl(var(--color-text-n0-color-text-secondary));
 *     --border:             hsl(var(--color-border-n0-color-borderprimary));
 *     --ring:               hsl(var(--color-border-n0-color-borderprimary-active));
 *     --destructive:        hsl(var(--color-semantics-error-n0-color-error));
 *     --primary:            hsl(var(--color-text-n0-color-text-primary));
 *     --primary-foreground: hsl(var(--color-background-n0-color-bg-primary));
 *   }
 * }
 */
`;

  return header + rootBlock + darkBlock + tailwindHint;
}

// ─── Run ──────────────────────────────────────────────────────────────────────
console.log('\n  generate-css.mjs');
console.log(`  Input:  ${INPUT}`);
console.log(`  Output: ${OUTPUT}\n`);

const css = buildCSS(tokens);
fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
fs.writeFileSync(OUTPUT, css);

const semanticCount = Object.keys(tokens.color.semantic).length;
const lightCount = Object.values(tokens.color.semantic).filter(v => v.light !== v.dark).length;
console.log(`  Semantic vars:      ${semanticCount}`);
console.log(`  Dark overrides:     ${lightCount} (tokens with different dark values)`);
console.log(`  Palette vars:       ${Object.values(tokens.color.palette).reduce((a, g) => a + Object.keys(g).length, 0)}`);
console.log(`  Font vars:          ${Object.keys(tokens.font.family).length} families`);
console.log(`  Radius vars:        ${Object.keys(tokens.radius).length}`);
console.log(`  Spacing vars:       ${Object.keys(tokens.spacing).length}`);
console.log(`\n  ✔  design-token.css written\n`);

/**
 * transform-tokens.mjs
 *
 * Stage 1 of the token pipeline.
 * Reads the raw Tokenhaus DTCG export and produces a clean dev-tokens.json
 * that your team owns and controls.
 *
 * Input:  design-tokens-YYYY-MM-DD.json  (Tokenhaus export)
 * Output: dev-tokens.json                (cleaned contract file)
 *
 * Usage:
 *   node transform-tokens.mjs
 *   node transform-tokens.mjs --input ./design-tokens-2026-03-23.json
 *   node transform-tokens.mjs --input ./tokens.json --output ./src/tokens/dev-tokens.json
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ─── CLI args ─────────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const getArg = (flag) => { const i = args.indexOf(flag); return i !== -1 ? args[i + 1] : null; };

const INPUT  = getArg('--input')  ?? path.join(__dirname, 'design-tokens-2026-03-23.json');
const OUTPUT = getArg('--output') ?? path.join(__dirname, './tokens/dev-tokens.json');

// ─── Load raw export ──────────────────────────────────────────────────────────
const raw = JSON.parse(fs.readFileSync(INPUT, 'utf8'));

// ─── Step 1: Build primitive swatch map  {alias-path → hex} ──────────────────
// e.g. "Color-Swatches.Neutral.n0-neutral-500" → "#192028"
function buildSwatchMap(data) {
  const map = {};
  const cs = data['Color-Swatches'] ?? {};
  for (const [group, tokens] of Object.entries(cs)) {
    if (typeof tokens !== 'object') continue;
    for (const [name, token] of Object.entries(tokens)) {
      if (token?.['$value'] && typeof token['$value'] === 'string' && token['$value'].startsWith('#')) {
        map[`Color-Swatches.${group}.${name}`] = token['$value'];
      }
    }
  }
  return map;
}

// ─── Step 2: Resolve alias references  "{X.Y.Z}" → actual value ──────────────
function resolveAlias(value, swatchMap, tokenData, depth = 0) {
  if (depth > 6) return value;
  if (typeof value !== 'string' || !value.startsWith('{')) return value;

  const key = value.slice(1, -1); // strip { }

  // Direct swatch lookup
  if (swatchMap[key]) return swatchMap[key];

  // Font-family lookup  e.g. {Font-family .family-giest}
  if (key.startsWith('Font-family .')) {
    const tokenKey = key.replace('Font-family .', '');
    const val = tokenData['Font-family ']?.[tokenKey]?.['$value'];
    if (val) return val;
  }

  // Text Primitives lookup  e.g. {Text Primitives .size.base}
  if (key.startsWith('Text Primitives .')) {
    const parts = key.replace('Text Primitives .', '').split('.');
    let node = tokenData['Text Primitives '];
    for (const p of parts) node = node?.[p];
    if (node?.['$value'] !== undefined) return node['$value'];
  }

  // Primitives lookup  e.g. {Primitives.border-radius.radius-md}
  if (key.startsWith('Primitives.')) {
    const parts = key.replace('Primitives.', '').split('.');
    let node = tokenData['Primitives'];
    for (const p of parts) node = node?.[p];
    if (node?.['$value'] !== undefined) return node['$value'];
  }

  // Spacing lookup  e.g. {Spacing.space-16}
  if (key.startsWith('Spacing.')) {
    const spacingKey = key.replace('Spacing.', '');
    const val = tokenData['Spacing']?.[spacingKey]?.['$value'];
    if (val !== undefined) return val;
  }

  // Properties Theme Engine  e.g. {Properties Theme Engine.Border.n0-color-borderPrimary}
  if (key.startsWith('Properties Theme Engine.')) {
    const parts = key.replace('Properties Theme Engine.', '').split('.');
    let node = tokenData['Properties Theme Engine'];
    for (const p of parts) node = node?.[p];
    if (node?.['$value']) {
      const v = node['$value'];
      if (typeof v === 'object' && v['Light']) {
        return resolveAlias(v['Light'], swatchMap, tokenData, depth + 1);
      }
      return resolveAlias(v, swatchMap, tokenData, depth + 1);
    }
  }

  // Component Theme Engine  e.g. {Component Theme Engine .Semantics.text.text-default}
  if (key.startsWith('Component Theme Engine .')) {
    const parts = key.replace('Component Theme Engine .', '').split('.');
    let node = tokenData['Component Theme Engine '];
    for (const p of parts) node = node?.[p];
    if (node?.['$value']) {
      const v = node['$value'];
      if (typeof v === 'object' && v['Light']) {
        return resolveAlias(v['Light'], swatchMap, tokenData, depth + 1);
      }
      return resolveAlias(v, swatchMap, tokenData, depth + 1);
    }
  }

  return value; // unresolvable — return as-is
}

// ─── Step 3: Resolve a mode-keyed $value object → {light, dark} ──────────────
function resolveModes(value, swatchMap, tokenData) {
  if (typeof value === 'string') {
    const resolved = resolveAlias(value, swatchMap, tokenData);
    return { light: resolved, dark: resolved };
  }
  if (typeof value === 'object' && value !== null) {
    const light = resolveAlias(value['Light'] ?? value['Mode 1'] ?? value['Default'] ?? Object.values(value)[0], swatchMap, tokenData);
    const dark  = resolveAlias(value['Dark']  ?? value['Mode 2'] ?? light, swatchMap, tokenData);
    return { light, dark };
  }
  return { light: value, dark: value };
}

// ─── Step 4: Walk a token collection and extract leaf tokens ──────────────────
function extractTokens(obj, swatchMap, tokenData, path = []) {
  const results = [];
  if (typeof obj !== 'object' || obj === null) return results;

  if ('$value' in obj) {
    // Leaf token
    const { light, dark } = resolveModes(obj['$value'], swatchMap, tokenData);
    results.push({
      path,
      type: obj['$type'] ?? 'unknown',
      light,
      dark,
      description: obj['$description'] ?? null,
    });
    return results;
  }

  for (const [key, val] of Object.entries(obj)) {
    if (key.startsWith('$')) continue;
    results.push(...extractTokens(val, swatchMap, tokenData, [...path, key]));
  }
  return results;
}

function hasButtonModes(value) {
  if (!value || typeof value !== 'object') return false;
  const keys = Object.keys(value);
  return (
    keys.includes('Primary') ||
    keys.includes('Secondary') ||
    keys.includes('Tertiary')
  );
}

function extractButtonTokensWithVariants(obj, swatchMap, tokenData, path = []) {
  const results = [];
  if (typeof obj !== 'object' || obj === null) return results;

  if ('$value' in obj) {
    const value = obj['$value'];
    const type = obj['$type'] ?? 'unknown';

    // Component button tokens are mode-split (Primary/Secondary/Tertiary).
    // Emit explicit variant-prefixed tokens to avoid key collisions.
    if (hasButtonModes(value)) {
      const darkResolved = value.Dark
        ? resolveAlias(value.Dark, swatchMap, tokenData)
        : null;

      for (const variant of ['Primary', 'Secondary', 'Tertiary']) {
        if (!value[variant]) continue;
        const lightResolved = resolveAlias(value[variant], swatchMap, tokenData);
        results.push({
          path: [variant.toLowerCase(), ...path],
          type,
          light: lightResolved,
          dark: darkResolved ?? lightResolved,
          description: obj['$description'] ?? null,
        });
      }

      // Backward compatibility: preserve unprefixed token as Primary mode.
      if (value.Primary) {
        const primaryResolved = resolveAlias(value.Primary, swatchMap, tokenData);
        results.push({
          path,
          type,
          light: primaryResolved,
          dark: darkResolved ?? primaryResolved,
          description: obj['$description'] ?? null,
        });
      }
      return results;
    }

    const { light, dark } = resolveModes(value, swatchMap, tokenData);
    results.push({
      path,
      type,
      light,
      dark,
      description: obj['$description'] ?? null,
    });
    return results;
  }

  for (const [key, val] of Object.entries(obj)) {
    if (key.startsWith('$')) continue;
    results.push(...extractButtonTokensWithVariants(val, swatchMap, tokenData, [...path, key]));
  }
  return results;
}

// ─── Step 5: Convert path array → clean CSS variable name ────────────────────
// e.g. ['Background', 'n0-color-bg-primary'] → 'color-bg-primary'
function pathToCssVar(path) {
  const cleaned = path
    .join('-')
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned;
}

// ─── Step 6: Build structured dev-tokens.json ────────────────────────────────
function buildDevTokens(data, swatchMap) {

  // ── Color palette (primitives) ──
  const palette = {};
  const cs = data['Color-Swatches'] ?? {};
  for (const [group, tokens] of Object.entries(cs)) {
    if (typeof tokens !== 'object') continue;
    const groupKey = group.toLowerCase().replace(/\s+/g, '-');
    palette[groupKey] = {};
    for (const [name, token] of Object.entries(tokens)) {
      if (token?.['$value'] && typeof token['$value'] === 'string' && token['$value'].startsWith('#')) {
        const nameKey = name.replace(/^n0-/, '');
        palette[groupKey][nameKey] = token['$value'];
      }
    }
  }

  // ── Semantic colors (Properties Theme Engine) ──
  const semantics = {};
  const pte = data['Properties Theme Engine'] ?? {};
  const pteTokens = extractTokens(pte, swatchMap, data);
  for (const t of pteTokens) {
    if (t.type !== 'color') continue;
    const cssVar = pathToCssVar(t.path);
    semantics[cssVar] = { light: t.light, dark: t.dark };
  }

  // Component tokens: buttons (color + sizing/state values)
  const buttonTokens = {};
  const componentButtons = data['Component Tokens ']?.['buttons'] ?? {};
  const extractedButtonTokens = extractButtonTokensWithVariants(componentButtons, swatchMap, data);
  for (const t of extractedButtonTokens) {
    const cssVar = pathToCssVar(['buttons', ...t.path]);
    buttonTokens[cssVar] = {
      type: t.type ?? 'unknown',
      light: t.light,
      dark: t.dark,
    };
  }

  // ── Font families ──
  const fonts = {};
  const ff = data['Font-family '] ?? {};
  for (const [key, token] of Object.entries(ff)) {
    if (token?.['$value']) {
      fonts[key.replace('family-', '')] = token['$value'];
    }
  }

  // ── Text scale primitives ──
  const textPrimitives = {};
  const tp = data['Text Primitives '] ?? {};
  const tpTokens = extractTokens(tp, swatchMap, data);
  for (const t of tpTokens) {
    const key = pathToCssVar(t.path);
    textPrimitives[key] = t.light;
  }

  // ── Border radius ──
  const radius = {};
  const pr = data['Primitives'] ?? {};
  for (const [key, token] of Object.entries(pr['border-radius'] ?? {})) {
    if (token?.['$value']) radius[key] = token['$value'];
  }

  // ── Spacing ──
  const spacing = {};
  const sp = data['Spacing'] ?? {};
  for (const [key, token] of Object.entries(sp)) {
    if (token?.['$value'] !== undefined && token['$value'] !== '') {
      spacing[key] = token['$value'];
    }
  }

  // ── Opacity ──
  const opacity = {};
  for (const [key, token] of Object.entries(pr['opacity'] ?? {})) {
    if (token?.['$value'] !== undefined && token['$value'] !== '') {
      opacity[key] = token['$value'];
    }
  }

  return {
    _meta: {
      generatedAt: new Date().toISOString(),
      source: path.basename(INPUT),
      version: '2.0.0',
    },
    color: {
      palette,
      semantic: semantics,
    },
    component: {
      buttons: buttonTokens,
    },
    font: {
      family: fonts,
      size: Object.fromEntries(
        Object.entries(textPrimitives).filter(([k]) => k.startsWith('size-'))
          .map(([k, v]) => [k.replace('size-', ''), v])
      ),
      weight: Object.fromEntries(
        Object.entries(textPrimitives).filter(([k]) => k.startsWith('weight-'))
          .map(([k, v]) => [k.replace('weight-', ''), v])
      ),
      lineHeight: Object.fromEntries(
        Object.entries(textPrimitives).filter(([k]) => k.startsWith('height-'))
          .map(([k, v]) => [k.replace('height-height-', ''), v])
      ),
      letterSpacing: Object.fromEntries(
        Object.entries(textPrimitives).filter(([k]) => k.startsWith('spacing-'))
          .map(([k, v]) => [k.replace('spacing-lettspace-', ''), v])
      ),
    },
    radius,
    spacing,
    opacity,
  };
}

// ─── Run ──────────────────────────────────────────────────────────────────────
console.log('\n  transform-tokens.mjs');
console.log(`  Input:  ${INPUT}`);
console.log(`  Output: ${OUTPUT}\n`);

const swatchMap = buildSwatchMap(raw);
console.log(`  Swatches resolved:  ${Object.keys(swatchMap).length} color primitives`);

const devTokens = buildDevTokens(raw, swatchMap);

const semanticCount = Object.keys(devTokens.color.semantic).length;
const paletteGroups = Object.keys(devTokens.color.palette).length;
console.log(`  Palette groups:     ${paletteGroups}`);
console.log(`  Semantic tokens:    ${semanticCount}`);
console.log(`  Font families:      ${Object.keys(devTokens.font.family).length}`);
console.log(`  Font sizes:         ${Object.keys(devTokens.font.size).length}`);
console.log(`  Radius steps:       ${Object.keys(devTokens.radius).length}`);
console.log(`  Spacing steps:      ${Object.keys(devTokens.spacing).length}`);

fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
fs.writeFileSync(OUTPUT, JSON.stringify(devTokens, null, 2));
console.log(`\n  ✔  dev-tokens.json written\n`);

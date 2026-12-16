import { test, expect, type Page } from '@playwright/test';
import Ajv2020 from 'ajv/dist/2020.js';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const DIST = path.join(ROOT, 'dist');

declare global {
  interface Window {
    bootToken?: string;
  }
}

interface PrecacheObjectEntry {
  url: string;
}

interface ManifestIcon {
  src?: string;
  sizes?: string;
  purpose?: string;
}

interface WebManifest {
  name: string;
  short_name: string;
  start_url: string;
  display: string;
  icons: ManifestIcon[];
}

const ajv = new Ajv2020({ allErrors: true, strict: false });
const validatePrecacheString = ajv.compile<string>({ type: 'string' });

const validatePrecacheObject = ajv.compile<PrecacheObjectEntry>({
  type: 'object',
  properties: {
    url: { type: 'string' },
  },
  required: ['url'],
});

const validateManifest = ajv.compile<WebManifest>({
  type: 'object',
  properties: {
    name: { type: 'string' },
    short_name: { type: 'string' },
    start_url: { type: 'string' },
    display: { type: 'string' },
    icons: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          src: { type: 'string' },
          sizes: { type: 'string' },
          purpose: { type: 'string' },
        },
      },
    },
  },
  required: ['name', 'short_name', 'start_url', 'display', 'icons'],
});

const TEMPLATE_IDS = [
  'rule-of-thirds',
  'golden-ratio-grid',
  'golden-spiral',
  'golden-triangle',
  'diagonal-method',
  'centered-symmetry',
  'leading-lines',
  'framing',
  'fill-the-frame',
  'rule-of-odds',
  'negative-space',
  'balance',
  'horizon-placement',
  'reels-safe-frame',
  'feed-crop-safe',
  'wide-selfie',
  'photo-dump-border',
  'pet-eye-level',
  'sunset-split',
  'food-45-plate',
  'group-head-arc',
  'portrait-eye-level',
  'portrait-lead-room',
  'portrait-three-quarter',
  'portrait-hands-purpose',
  'portrait-weight-shift',
  'portrait-wall-lean',
  'portrait-seated-lean',
  'portrait-look-back',
  'portrait-walk-toward',
  'portrait-window-light',
  'portrait-golden-backlight',
  'portrait-clean-halo',
  'portrait-step-back-zoom',
  'portrait-joint-safe-crop',
  'portrait-midday-shade',
] as const;

async function exists(filePath: string): Promise<boolean> {
  try {
    return (await stat(filePath)).isFile();
  } catch {
    return false;
  }
}

function normalizePrecacheUrl(raw: string): string {
  return raw
    .replace(/^https?:\/\/[^/]+/i, '')
    .replace(/^\/+/, '')
    .split('?')[0]!
    .split('#')[0]!;
}

function balancedBracketSlice(source: string, openIndex: number): string | null {
  if (openIndex < 0 || source[openIndex] !== '[') return null;
  let depth = 0;
  let inString = false;
  let quote = '';
  let escaped = false;

  for (let index = openIndex; index < source.length; index += 1) {
    const char = source[index];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === quote) {
        inString = false;
      }

      continue;
    }

    if (char === '"' || char === "'") {
      inString = true;
      quote = char;
      continue;
    }

    if (char === '[') {
      depth += 1;
    } else if (char === ']') {
      depth -= 1;

      if (depth === 0) {
        return source.slice(openIndex, index + 1);
      }
    }
  }

  return null;
}

function extractPrecacheUrls(sw: string): string[] {
  const arraySlices: string[] = [];
  const callIndex = sw.indexOf('precacheAndRoute(');

  if (callIndex >= 0) {
    const openIndex = sw.indexOf('[', callIndex);
    const slice = balancedBracketSlice(sw, openIndex);

    if (slice) arraySlices.push(slice);
  }

  const varMatch = /(?:const|let|var)\s+precacheManifest\s*=\s*/.exec(sw);

  if (varMatch) {
    const afterAssign = varMatch.index + varMatch[0].length;
    const openIndex = sw.indexOf('[', afterAssign);

    if (openIndex === afterAssign) {
      const slice = balancedBracketSlice(sw, openIndex);

      if (slice) arraySlices.push(slice);
    }
  }

  for (const slice of arraySlices) {
    let parsed: unknown;

    try {
      parsed = JSON.parse(slice);
    } catch {
      continue;
    }

    if (!Array.isArray(parsed)) continue;
    const urls: string[] = [];

    for (const entry of parsed) {
      if (validatePrecacheString(entry)) {
        urls.push(entry);
      } else if (validatePrecacheObject(entry)) {
        urls.push(entry.url);
      }
    }

    if (urls.length > 0) return urls;
  }

  const fallback: string[] = [];
  const regex = /\burl\s*:\s*["']([^"']+)["']/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(sw)) !== null) {
    if (match[1]) fallback.push(match[1]);
  }

  return fallback;
}

function assertNoAutomaticSkipWaiting(sw: string): void {
  expect(sw).not.toMatch(/clientsClaim/i);
  expect(sw).not.toMatch(/skipWaiting\s*:\s*(?:true|!0)/i);
  expect(sw).not.toMatch(/clientsClaim\s*:\s*(?:true|!0)/i);

  const regex = /skipWaiting\s*\(/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(sw)) !== null) {
    const before = sw.slice(Math.max(0, match.index - 300), match.index);
    const after = sw.slice(match.index, Math.min(sw.length, match.index + 120));
    const context = `${before}${after}`;
    expect(
      /SKIP_WAITING/.test(context) || /addEventListener\(["']message["']/.test(context),
      'skipWaiting() may only be reachable from the SKIP_WAITING message handler',
    ).toBe(true);
  }
}

async function dismissOnboardingIfPresent(page: Page): Promise<void> {
  const allow = page.getByTestId('allow-camera');
  const onboarding = page.getByTestId('onboarding');

  if (!(await onboarding.isVisible().catch(() => false))) {
    await expect(allow).toBeVisible();
  }

  if (await onboarding.isVisible().catch(() => false)) {
    const skip = page.getByTestId('onboarding-skip');

    if (await skip.isVisible().catch(() => false)) {
      await skip.click();
    } else {
      await page.getByTestId('onboarding-done').click();
    }

    await expect(onboarding).toBeHidden();
  }

  await expect(allow).toBeVisible();
}

async function waitForVideoReady(page: Page): Promise<void> {
  const video = page.getByTestId('viewfinder-video');
  await expect(video).toBeVisible();
  await expect
    .poll(
      async () =>
        video.evaluate((el) => {
          if (!(el instanceof HTMLVideoElement)) return false;

          return el.readyState >= 2 && el.videoWidth > 0 && el.videoHeight > 0 && !el.paused;
        }),
      { timeout: 20_000, message: 'fake camera video should deliver frames' },
    )
    .toBe(true);
}

function getBaseUrl(): string {
  const configured = test.info().project.use.baseURL;

  if (configured !== undefined && configured.length > 0) return configured;

  return 'http://127.0.0.1:4173';
}

test.describe('Adiwarna PWA artifacts and offline behavior', () => {
  test('build artifacts: HTML privacy, manifest, complete precache, offline template data', async () => {
    const indexPath = path.join(DIST, 'index.html');
    const manifestPath = path.join(DIST, 'manifest.webmanifest');
    const swPath = path.join(DIST, 'sw.js');
    const headersPath = path.join(DIST, '_headers');

    expect(await exists(indexPath)).toBe(true);
    expect(await exists(manifestPath)).toBe(true);
    expect(await exists(swPath)).toBe(true);
    expect(await exists(headersPath)).toBe(true);

    const indexHtml = await readFile(indexPath, 'utf8');
    expect(indexHtml.length).toBeGreaterThan(0);
    expect(indexHtml).toMatch(/rel=["']manifest["']/);
    expect(indexHtml).toMatch(/rel=["']apple-touch-icon["']/);
    expect(indexHtml).toContain('/icons/apple-touch-180.png');
    expect(indexHtml.toLowerCase()).not.toContain('cloudflareinsights');

    const tagUrls: string[] = [];
    const scriptPattern = /<script\b[^>]*\bsrc=["']([^"']+)["']/gi;
    let tagMatch: RegExpExecArray | null;

    while ((tagMatch = scriptPattern.exec(indexHtml)) !== null) {
      if (tagMatch[1]) tagUrls.push(tagMatch[1]);
    }

    const linkPattern = /<link\b[^>]*\bhref=["']([^"']+)["']/gi;

    while ((tagMatch = linkPattern.exec(indexHtml)) !== null) {
      if (tagMatch[1]) tagUrls.push(tagMatch[1]);
    }

    expect(tagUrls.length).toBeGreaterThan(0);

    for (const url of tagUrls) {
      expect(url.startsWith('//'), `protocol-relative URL in index.html: ${url}`).toBe(false);
      expect(
        url.startsWith('/') || url.startsWith('data:'),
        `external URL in index.html: ${url}`,
      ).toBe(true);
    }

    const assetsDir = path.join(DIST, 'assets');
    const assetFiles = await readdir(assetsDir);
    const cssFiles = assetFiles.filter((file) => file.endsWith('.css'));
    const jsFiles = assetFiles.filter((file) => file.endsWith('.js'));
    expect(jsFiles.length).toBeGreaterThan(0);

    for (const cssFile of cssFiles) {
      const css = await readFile(path.join(assetsDir, cssFile), 'utf8');
      expect(css).not.toMatch(/url\(\s*["']?https?:/i);
      expect(css).not.toMatch(/@import\s+(?:url\()?["']?https?:/i);
    }

    const manifestRaw: unknown = JSON.parse(await readFile(manifestPath, 'utf8'));
    expect(validateManifest(manifestRaw), JSON.stringify(validateManifest.errors)).toBe(true);

    if (!validateManifest(manifestRaw)) throw new Error('Invalid manifest');

    expect(manifestRaw.start_url).toBe('/');
    expect(manifestRaw.display).toBe('standalone');

    const iconInfos = manifestRaw.icons;

    expect(iconInfos.some((icon) => icon.sizes === '192x192' && icon.src !== undefined)).toBe(true);
    expect(iconInfos.some((icon) => icon.sizes === '512x512' && icon.src !== undefined)).toBe(true);
    expect(
      iconInfos.some(
        (icon) =>
          icon.purpose?.split(/\s+/).includes('maskable') === true && icon.src !== undefined,
      ),
    ).toBe(true);

    for (const icon of iconInfos) {
      if (icon.src === undefined) continue;
      const relative = icon.src.startsWith('/') ? icon.src.slice(1) : icon.src;
      expect(await exists(path.join(DIST, relative)), `manifest icon missing: ${icon.src}`).toBe(
        true,
      );
    }

    for (const required of [
      'favicon.svg',
      'icons/apple-touch-180.png',
      'icons/icon-192.png',
      'icons/icon-512.png',
      'icons/icon-maskable-512.png',
    ]) {
      expect(await exists(path.join(DIST, required)), `asset missing: ${required}`).toBe(true);
    }

    const sw = await readFile(swPath, 'utf8');
    expect(sw.length).toBeGreaterThan(0);
    assertNoAutomaticSkipWaiting(sw);

    const precacheUrls = extractPrecacheUrls(sw);
    expect(precacheUrls.length).toBeGreaterThan(0);
    const normalizedPrecache = new Set(precacheUrls.map(normalizePrecacheUrl));

    const referencedAssets = tagUrls.flatMap((url) => {
      const normalized = normalizePrecacheUrl(url);

      return normalized.startsWith('assets/') ? [normalized] : [];
    });

    expect(referencedAssets.length).toBeGreaterThan(0);
    expect(referencedAssets.some((url) => url.endsWith('.js'))).toBe(true);

    const expectedPrecache = new Set<string>([
      ...referencedAssets,
      'index.html',
      'manifest.webmanifest',
      'favicon.svg',
      'icons/apple-touch-180.png',
      'icons/icon-192.png',
      'icons/icon-512.png',
      'icons/icon-maskable-512.png',
    ]);

    for (const expectedUrl of expectedPrecache) {
      expect(normalizedPrecache.has(expectedUrl), `precache missing: ${expectedUrl}`).toBe(true);
    }

    expect(
      [...normalizedPrecache].some((url) => /(^|\/)_headers$/.test(url)),
      '_headers must not be precached',
    ).toBe(false);

    for (const precached of normalizedPrecache) {
      expect(
        await exists(path.join(DIST, precached)),
        `precached file missing on disk: ${precached}`,
      ).toBe(true);
    }

    let jsBundle = '';

    for (const jsFile of jsFiles) {
      jsBundle += await readFile(path.join(assetsDir, jsFile), 'utf8');
    }

    for (const id of TEMPLATE_IDS) {
      expect(jsBundle, `template id missing from built JS bundle: ${id}`).toContain(id);
    }
  });

  test('offline reload keeps the app shell, templates, camera, capture, and help usable', async ({
    page,
    context,
  }) => {
    test.setTimeout(90_000);
    const baseUrl = getBaseUrl();
    const baseOrigin = new URL(baseUrl).origin;
    const violations: string[] = [];
    const requests: string[] = [];

    context.on('request', (request) => {
      const url = request.url();
      requests.push(url);

      try {
        const parsed = new URL(url);

        if (parsed.protocol === 'data:' || parsed.protocol === 'blob:') return;

        if (parsed.origin !== baseOrigin) violations.push(url);
      } catch {
        violations.push(url);
      }
    });

    await page.goto('/');
    await dismissOnboardingIfPresent(page);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await dismissOnboardingIfPresent(page);
    await expect
      .poll(async () => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), {
        timeout: 15_000,
      })
      .toBe(true);

    try {
      await context.setOffline(true);
      await page.reload();
      await expect(page.getByTestId('allow-camera')).toBeVisible();

      await page.getByTestId('allow-camera').click();
      await expect(page.getByTestId('viewfinder')).toBeVisible();
      await waitForVideoReady(page);

      await page.getByTestId('template-chip').click();
      const picker = page.getByTestId('template-picker');
      await expect(picker).toBeVisible();
      await page.getByTestId('template-tab-modern').click();
      await expect(page.getByTestId('template-card-reels-safe-frame')).toBeVisible();
      await page.getByTestId('template-tab-fun').click();
      await expect(page.getByTestId('template-card-pet-eye-level')).toBeVisible();
      await page.getByTestId('template-tab-people').click();
      await expect(page.getByTestId('template-card-portrait-eye-level')).toBeVisible();
      await page.getByTestId('template-tab-classic').click();
      await page.getByTestId('template-card-rule-of-thirds').click();
      await expect(
        page.getByTestId('overlay').locator('svg[data-template="rule-of-thirds"]'),
      ).toBeVisible();

      if (await picker.isVisible().catch(() => false)) {
        await page.keyboard.press('Escape');
      }

      await expect(picker).toBeHidden();

      await page.getByTestId('shutter').click();
      await expect(page.getByTestId('preview-sheet')).toBeVisible();
      const preview = page.getByTestId('preview-image');
      await expect(preview).toBeVisible();
      await expect
        .poll(async () =>
          preview.evaluate((el) => {
            const img = el instanceof HTMLImageElement ? el : el.querySelector('img');

            return !!img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0;
          }),
        )
        .toBe(true);
      await page.getByTestId('retake-photo').click();
      await expect(page.getByTestId('preview-sheet')).toBeHidden();
      await waitForVideoReady(page);

      await page.getByTestId('help-button').click();
      const helpSheet = page.getByTestId('help-sheet');
      await expect(helpSheet).toBeVisible();
      await expect(helpSheet).toContainText('Photos and camera frames stay on-device');
      await page.keyboard.press('Escape');
      await expect(helpSheet).toBeHidden();

      expect(violations).toEqual([]);
      expect(requests.length).toBeGreaterThan(0);
    } finally {
      await context.setOffline(false);
    }
  });

  test('fresh load does not auto-reload or show an update banner', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'bootToken', {
        value: `${Date.now()}-${Math.random()}`,
        configurable: true,
      });
    });
    await page.goto('/');
    await dismissOnboardingIfPresent(page);

    const token = await page.evaluate(() => window.bootToken ?? null);

    expect(token).toBeTruthy();

    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.waitForTimeout(750);

    const after = await page.evaluate(() => window.bootToken ?? null);

    expect(after).toBe(token);
    await expect(page.getByTestId('update-banner')).toBeHidden();
  });
});

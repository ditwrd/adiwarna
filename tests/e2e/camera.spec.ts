import { test, expect, type Locator, type Page } from '@playwright/test';
import Ajv2020 from 'ajv/dist/2020.js';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { ExtendedTrackCapabilities } from '../../src/lib/camera/capabilities';

const icon192Path = path.resolve(import.meta.dirname, '../../public/icons/icon-192.png');
const SETTINGS_KEY = 'adiwarna.settings.v1';

const ajv = new Ajv2020({ allErrors: true, strict: false });

interface StoredSettingsSnapshot {
  templateId: string;
  opacity: number;
}

const validateStoredSettings = ajv.compile<StoredSettingsSnapshot>({
  type: 'object',
  properties: {
    templateId: { type: 'string' },
    opacity: { type: 'number' },
  },
  required: ['templateId', 'opacity'],
});

type CapabilityRange = NonNullable<ExtendedTrackCapabilities['zoom']>;

type TemplateCategory = 'classic' | 'modern' | 'fun' | 'people';

interface TemplateInfo {
  id: string;
  name: string;
  category: TemplateCategory;
  tip: string;
}

interface ViewBox {
  width: number;
  height: number;
}

const TEMPLATES: readonly TemplateInfo[] = [
  {
    id: 'rule-of-thirds',
    name: 'Rule of Thirds',
    category: 'classic',
    tip: "Put your subject's eyes or main edge on a crossing point — not dead center — and keep the horizon on a horizontal line.",
  },
  {
    id: 'golden-ratio-grid',
    name: 'Golden Ratio Grid (Phi)',
    category: 'classic',
    tip: 'Place your subject a little closer to center than with thirds — the golden ratio feels ordered and gentle, ideal for calm layered scenes.',
  },
  {
    id: 'golden-spiral',
    name: 'Golden Spiral',
    category: 'classic',
    tip: 'Put the center of action at the spiral eye and let the curve lead the eye inward — ideal for stairs, waves, smoke, or curls.',
  },
  {
    id: 'golden-triangle',
    name: 'Golden Triangle',
    category: 'classic',
    tip: 'Line a real diagonal edge such as a road, roofline, or row of people up with the long diagonal, then place your subject in the largest triangle.',
  },
  {
    id: 'diagonal-method',
    name: 'Diagonal Method',
    category: 'classic',
    tip: 'Put the one precise detail that matters — an eye, a hand, or a product logo — exactly on a diagonal line.',
  },
  {
    id: 'centered-symmetry',
    name: 'Centered Symmetry',
    category: 'classic',
    tip: 'Split the frame into equal halves and keep your subject dead center — use this only when the scene on both sides really mirrors.',
  },
  {
    id: 'leading-lines',
    name: 'Leading Lines',
    category: 'classic',
    tip: 'Find a line in the scene — a road, railing, or wall edge — align its edge with a guide, and place your subject where the lines meet.',
  },
  {
    id: 'framing',
    name: 'Framing (Frame Within Frame)',
    category: 'classic',
    tip: 'Use a doorway, window, arch, or branches to surround your subject, and keep the opening roughly 10% in from the edges.',
  },
  {
    id: 'fill-the-frame',
    name: 'Fill the Frame',
    category: 'classic',
    tip: 'Move closer until your subject or pattern runs off the edges and cuts out clutter — let one shape own the frame.',
  },
  {
    id: 'rule-of-odds',
    name: 'Rule of Odds',
    category: 'classic',
    tip: 'Group an odd number of similar things — 3, 5, or 7 — and place the middle one at the emphasized center slot.',
  },
  {
    id: 'negative-space',
    name: 'Negative Space',
    category: 'classic',
    tip: 'Keep your subject small in one corner third and let the rest be simple sky or wall — the empty space is the picture.',
  },
  {
    id: 'balance',
    name: 'Balance',
    category: 'classic',
    tip: 'A big subject on one side needs a smaller or lighter counterweight on the other side — check the frame is not heavy on just one edge.',
  },
  {
    id: 'horizon-placement',
    name: 'Horizon Placement',
    category: 'classic',
    tip: 'Choose big sky by putting the horizon on the lower third, or big ground by raising it to the upper third — never split the frame in half unless the reflection is the point.',
  },
  {
    id: 'reels-safe-frame',
    name: 'Reels / TikTok Safe Frame',
    category: 'modern',
    tip: 'Keep faces and captions inside the clear middle band and let the scene fill the outer edges — the bands are derived guidance, not a platform spec.',
  },
  {
    id: 'feed-crop-safe',
    name: '4:5 Feed / 3:4 Crop Safe',
    category: 'modern',
    tip: 'Shoot 3:4 full frame but keep your subject inside the 4:5 inner box so it posts cleanly either way.',
  },
  {
    id: 'wide-selfie',
    name: '0.5× Wide Selfie',
    category: 'modern',
    tip: 'Hold the phone high and wide, keep your face upper-center in the ring, and leave the bottom clear of app UI.',
  },
  {
    id: 'photo-dump-border',
    name: 'Photo Dump Film Border',
    category: 'modern',
    tip: 'Keep heads and hands inside the inner box — the film border goes outside it, so nothing important gets cropped later.',
  },
  {
    id: 'pet-eye-level',
    name: 'Pet Eye-Level',
    category: 'fun',
    tip: "Get down to your pet's eye height so their eyes sit on the upper third, not at the top of the frame, and keep their body inside the crop guide.",
  },
  {
    id: 'sunset-split',
    name: 'Mountain / Sky Split (Sunset Rule)',
    category: 'fun',
    tip: 'Pick your dominant half — big sky or big ground — and put the sun or mountain peak on a crossing point, never dead center.',
  },
  {
    id: 'food-45-plate',
    name: 'Food 45° Plate',
    category: 'fun',
    tip: 'Shoot from 45 degrees above with the plate centered and a little table showing around it — not straight down and not flat-on.',
  },
  {
    id: 'group-head-arc',
    name: 'Group Photo Head Arc',
    category: 'fun',
    tip: 'Put every pair of eyes on the same shallow arc near the upper third, keep heads clear of the top edge, and keep bodies inside the bottom margin.',
  },
  {
    id: 'portrait-eye-level',
    name: 'Eye-Level Headshot',
    category: 'people',
    tip: 'Raise the phone to her eye level and step back. Put her eyes on the upper third line, leave a small gap above her hair, and crop at mid-chest — never through her neck or chin.',
  },
  {
    id: 'portrait-lead-room',
    name: 'Look Room (Lead Room)',
    category: 'people',
    tip: 'For a three-quarter or profile view, put her face on the left third and leave the right side open in the direction she is looking. Mirror it if she looks left, and keep more space in front of her nose than behind her head.',
  },
  {
    id: 'portrait-three-quarter',
    name: '3/4 Turn & Jawline',
    category: 'people',
    tip: 'Turn her body 30–45° away from the camera, then bring her face back toward you so both eyes show. Ask her to ease her forehead forward and lower her chin a touch — never tilt her chin up.',
  },
  {
    id: 'portrait-hands-purpose',
    name: 'Hands With Purpose',
    category: 'people',
    tip: 'Give her hands a job: light fingertips at her hair or collarbone, one hand on her hip, or a thumb in a pocket. Keep the elbow slightly out, show the side of the hand, and never press a palm into her cheek.',
  },
  {
    id: 'portrait-weight-shift',
    name: 'Weight Shift S-Curve',
    category: 'people',
    tip: 'For a full-body pose, put her weight on her back leg, soften her front knee, and shift one hip slightly out. Angle her shoulders a little and leave a small gap above her hair and below her shoes.',
  },
  {
    id: 'portrait-wall-lean',
    name: 'Wall Lean',
    category: 'people',
    tip: 'Lean her back or one shoulder lightly against a wall or railing, shift her weight onto one leg, and give one hand a job — pocket, behind her back, or on her hip. Keep a little space between her body and the wall.',
  },
  {
    id: 'portrait-seated-lean',
    name: 'Seated Edge Lean',
    category: 'people',
    tip: 'Sit her near the front edge of the seat, lean her chest slightly toward you from the waist, and rest her hands or elbows on her knees or lap. Angle her legs to one side instead of pointing them straight at the lens.',
  },
  {
    id: 'portrait-look-back',
    name: 'Look Back Over Shoulder',
    category: 'people',
    tip: 'Stand her side-on or slightly away, keep her spine tall, and have her turn her head back over the leading shoulder toward you. Keep her hands loose or one in a pocket, and watch for neck creases.',
  },
  {
    id: 'portrait-walk-toward',
    name: 'Walking Candid',
    category: 'people',
    tip: 'Ask her to walk slowly toward you while doing something natural — fixing her hair, holding a jacket, or swinging her arms. Shoot several frames mid-stride with her whole body inside the frame.',
  },
  {
    id: 'portrait-window-light',
    name: 'Window Light at 45°',
    category: 'people',
    tip: 'Put her about a metre from a large window at 45° to one side and turn her nose slightly toward the light. Keep her body toward the camera, soften the light with a sheer curtain, and bounce light onto the dark cheek with a white wall.',
  },
  {
    id: 'portrait-golden-backlight',
    name: 'Golden Hour Backlight',
    category: 'people',
    tip: 'Put the low golden-hour sun behind her or just behind one shoulder, not behind you. Tap her face and lower exposure until skin keeps detail, and turn her toward a bright wall or open sky if her face goes too dark.',
  },
  {
    id: 'portrait-clean-halo',
    name: 'Clean Background Halo',
    category: 'people',
    tip: 'Step her forward away from the background and check what sits behind her head and shoulders. Keep that halo plain and contrasting — shift your angle if a pole, bright patch, or strong line touches her outline.',
  },
  {
    id: 'portrait-step-back-zoom',
    name: 'Step Back & Zoom (2×–3×)',
    category: 'people',
    tip: 'Back up and use 2× or 3× instead of leaning in at 0.5× or 1×. Aim for her head and hair to fill about a third to half of the frame height, keep both eyes sharp, and leave a little space around her hair.',
  },
  {
    id: 'portrait-joint-safe-crop',
    name: 'Joint-Safe Crop',
    category: 'people',
    tip: 'Crop between joints, never through them: stop at mid-chest, waist, or mid-thigh. Keep her chin, ears, and whole hands in frame, and watch wrists, elbows, knees, and ankles at the edges.',
  },
  {
    id: 'portrait-midday-shade',
    name: 'Midday Open Shade',
    category: 'people',
    tip: 'At midday, move her just inside the edge of open shade with no leaf shadows on her face, then turn her to face the bright open side. Turn off nearby room lights so mixed color casts do not land on her skin.',
  },
];

function templateInfo(id: string): TemplateInfo {
  const found = TEMPLATES.find((template) => template.id === id);

  if (!found) throw new Error(`Unknown template fixture: ${id}`);

  return found;
}

async function readStoredSettings(page: Page): Promise<StoredSettingsSnapshot | null> {
  const raw = await page.evaluate((key) => localStorage.getItem(key), SETTINGS_KEY);

  if (!raw) return null;

  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  return validateStoredSettings(parsed) ? parsed : null;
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

async function gotoEntry(page: Page): Promise<void> {
  await page.goto('/');
  await dismissOnboardingIfPresent(page);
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

async function startCamera(page: Page): Promise<void> {
  await gotoEntry(page);
  await page.getByTestId('allow-camera').click();
  await expect(page.getByTestId('viewfinder')).toBeVisible();
  await waitForVideoReady(page);
}

async function chooseTemplate(page: Page, info: TemplateInfo): Promise<void> {
  const picker = page.getByTestId('template-picker');

  if (!(await picker.isVisible().catch(() => false))) {
    await page.getByTestId('template-chip').click();
  }

  await expect(picker).toBeVisible();
  await page.getByTestId(`template-tab-${info.category}`).click();
  const card = page.getByTestId(`template-card-${info.id}`);
  await expect(card).toBeVisible();
  await card.click();
  await expect(
    page.getByTestId('overlay').locator(`svg[data-template="${info.id}"]`).first(),
  ).toBeVisible();

  if (await picker.isVisible().catch(() => false)) {
    await page.keyboard.press('Escape');
  }

  await expect(picker).toBeHidden();
}

async function captureAndWaitForPreview(page: Page): Promise<Locator> {
  await page.getByTestId('shutter').click();
  await expect(page.getByTestId('preview-sheet')).toBeVisible();
  const image = page.getByTestId('preview-image');
  await expect(image).toBeVisible();
  await expect
    .poll(
      async () =>
        image.evaluate((el) => {
          const img = el instanceof HTMLImageElement ? el : el.querySelector('img');

          return (
            !!img &&
            img.complete &&
            img.naturalWidth > 0 &&
            img.naturalHeight > 0 &&
            img.src.startsWith('blob:')
          );
        }),
      { message: 'preview image should be a decoded blob image' },
    )
    .toBe(true);

  const src = await image.evaluate((el) => {
    const img = el instanceof HTMLImageElement ? el : el.querySelector('img');

    return img?.src ?? '';
  });

  expect(src.startsWith('blob:')).toBe(true);

  return image;
}

async function decodedImageInfo(image: Locator): Promise<{
  width: number;
  height: number;
  pixel: number[];
}> {
  return image.evaluate((el) => {
    const img = el instanceof HTMLImageElement ? el : el.querySelector('img');

    if (!img) throw new Error('Preview image element missing');
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');

    if (!ctx) throw new Error('2D context unavailable');
    ctx.drawImage(img, 0, 0);

    const sample = ctx.getImageData(
      Math.floor(canvas.width / 2),
      Math.floor(canvas.height / 2),
      1,
      1,
    ).data;

    return { width: canvas.width, height: canvas.height, pixel: Array.from(sample) };
  });
}

async function openControls(page: Page): Promise<void> {
  const sheet = page.getByTestId('controls-sheet');

  if (!(await sheet.isVisible().catch(() => false))) {
    await page.getByTestId('controls-toggle').click();
  }

  await expect(sheet).toBeVisible();
}

async function closeControls(page: Page): Promise<void> {
  const sheet = page.getByTestId('controls-sheet');

  if (!(await sheet.isVisible().catch(() => false))) return;
  const close = page.locator('[data-testid="close-sheet"]:visible').first();

  if ((await close.count()) > 0) {
    await close.click();
  } else {
    await page.keyboard.press('Escape');
  }

  if (await sheet.isVisible().catch(() => false)) {
    await page.getByTestId('controls-toggle').click();
  }

  await expect(sheet).toBeHidden();
}

async function readOverlayOpacity(page: Page): Promise<number> {
  return page.getByTestId('overlay').evaluate((el) => {
    const nodes = [el, el.querySelector('svg')].filter((node): node is Element => node !== null);

    const opacities = nodes.map((node) => {
      const raw = getComputedStyle(node).opacity;
      const value = Number.parseFloat(raw);

      return Number.isFinite(value) ? value : 1;
    });

    return Math.min(...opacities);
  });
}

async function setRangeValue(locator: Locator, value: string): Promise<void> {
  await locator.evaluate((el, next) => {
    if (!(el instanceof HTMLInputElement)) throw new Error('Expected an HTMLInputElement');
    const input = el;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;

    if (setter) setter.call(input, next);
    else input.value = next;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
}

async function toggleIsOn(locator: Locator): Promise<boolean> {
  return locator.evaluate((el) => {
    const ariaPressed = el.getAttribute('aria-pressed');

    if (ariaPressed !== null) return ariaPressed === 'true';
    const ariaChecked = el.getAttribute('aria-checked');

    if (ariaChecked !== null) return ariaChecked === 'true';

    if (el instanceof HTMLInputElement) return el.checked;
    const dataState = el.getAttribute('data-state');

    return dataState === 'on' || dataState === 'checked' || dataState === 'true';
  });
}

async function setToggle(locator: Locator, on: boolean): Promise<void> {
  if ((await toggleIsOn(locator)) !== on) {
    await locator.click();
  }

  await expect.poll(() => toggleIsOn(locator)).toBe(on);
}

function parseViewBox(raw: string | null): ViewBox {
  expect(raw).toBeTruthy();
  const parts = (raw ?? '').trim().split(/\s+/).map(Number);
  expect(parts).toHaveLength(4);
  const [minX, minY, width, height] = parts;
  expect(minX).toBe(0);
  expect(minY).toBe(0);
  expect(width).toBeGreaterThan(0);
  expect(height).toBeGreaterThan(0);

  return { width: width ?? 0, height: height ?? 0 };
}

test.describe('Adiwarna camera flow', () => {
  test('core flow: live viewfinder, overlay, capture, save, retake', async ({ page }) => {
    await startCamera(page);

    const picker = page.getByTestId('template-picker');
    await page.getByTestId('template-chip').click();
    await expect(picker).toBeVisible();
    await page.getByTestId('template-tab-classic').click();
    await page.getByTestId('template-card-rule-of-thirds').click();
    await expect(
      page.getByTestId('overlay').locator('svg[data-template="rule-of-thirds"]'),
    ).toBeVisible();

    if (await picker.isVisible().catch(() => false)) {
      await page.keyboard.press('Escape');
    }

    await expect(picker).toBeHidden();

    const overlay = page.getByTestId('overlay');
    const svg = overlay.locator('svg[data-template="rule-of-thirds"]').first();
    await expect(svg).toBeVisible();
    await expect(svg).toHaveAttribute('aria-hidden', 'true');
    await expect(svg).toHaveAttribute('focusable', 'false');
    const preserve = await svg.getAttribute('preserveAspectRatio');
    expect((preserve ?? '').toLowerCase()).not.toContain('none');

    const box = parseViewBox(await svg.getAttribute('viewBox'));
    expect(box.width).toBeCloseTo(1000, 1);
    expect(box.height).toBeGreaterThan(0);
    expect(await overlay.locator('[style]').count()).toBe(0);

    const lines = svg.locator('line');
    expect(await lines.count()).toBeGreaterThanOrEqual(4);

    const lineData = await lines.evaluateAll((nodes) =>
      nodes.map((node) => ({
        x1: Number(node.getAttribute('x1')),
        y1: Number(node.getAttribute('y1')),
        x2: Number(node.getAttribute('x2')),
        y2: Number(node.getAttribute('y2')),
        vectorEffect: node.getAttribute('vector-effect'),
      })),
    );

    for (const line of lineData) {
      expect(line.vectorEffect).toBe('non-scaling-stroke');
    }

    const verticals = lineData.filter(
      (line) => Math.abs(line.x1 - line.x2) < 0.01 && Math.abs(line.y1 - line.y2) > 1,
    );

    const horizontals = lineData.filter(
      (line) => Math.abs(line.y1 - line.y2) < 0.01 && Math.abs(line.x1 - line.x2) > 1,
    );

    expect(verticals.some((line) => Math.abs(line.x1 - box.width / 3) < 0.5)).toBe(true);
    expect(verticals.some((line) => Math.abs(line.x1 - (box.width * 2) / 3) < 0.5)).toBe(true);
    expect(horizontals.some((line) => Math.abs(line.y1 - box.height / 3) < 0.5)).toBe(true);
    expect(horizontals.some((line) => Math.abs(line.y1 - (box.height * 2) / 3) < 0.5)).toBe(true);
    expect(await svg.locator('circle').count()).toBeGreaterThanOrEqual(4);

    const overlayToggle = page.getByTestId('overlay-toggle');
    await expect(overlayToggle).toHaveAttribute('aria-pressed', 'true');
    await overlayToggle.click();
    await expect(overlayToggle).toHaveAttribute('aria-pressed', 'false');
    await expect(overlay).toBeHidden();
    await overlayToggle.click();
    await expect(overlayToggle).toHaveAttribute('aria-pressed', 'true');
    await expect(overlay).toBeVisible();

    const shutter = page.getByTestId('shutter');
    await expect(shutter).toHaveAccessibleName(/take photo/i);
    const previewImage = await captureAndWaitForPreview(page);
    const info = await decodedImageInfo(previewImage);
    expect(info.width).toBeGreaterThan(0);
    expect(info.height).toBeGreaterThan(0);
    expect(info.pixel).toHaveLength(4);
    expect(info.pixel.some((channel) => channel > 0)).toBe(true);

    await expect(page.getByTestId('burn-disclosure')).toBeHidden();

    const canShare = await page.evaluate(() => {
      try {
        if (typeof navigator.share === 'undefined' || typeof navigator.canShare === 'undefined') {
          return false;
        }

        const file = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'photo.jpg', {
          type: 'image/jpeg',
        });

        return navigator.canShare({ files: [file] }) === true;
      } catch {
        return false;
      }
    });

    const shareButton = page.getByTestId('share-photo');

    if (canShare) {
      await expect(shareButton).toBeVisible();
    } else {
      await expect(shareButton).toBeHidden();
    }

    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('save-photo').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.jpg$/i);
    const downloadedPath = await download.path();
    expect(downloadedPath).toBeTruthy();

    if (!downloadedPath) throw new Error('Download path missing');
    const bytes = await readFile(downloadedPath);
    expect(bytes.length).toBeGreaterThan(100);
    expect([...bytes.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);

    await page.getByTestId('retake-photo').click();
    await expect(page.getByTestId('preview-sheet')).toBeHidden();
    await expect(page.getByTestId('viewfinder')).toBeVisible();
    await waitForVideoReady(page);
    await expect(shutter).toBeVisible();
  });

  test('all 36 templates are selectable with overlay, chip, and tip updates', async ({ page }) => {
    test.setTimeout(120_000);
    await startCamera(page);

    let previousTip = '';

    for (const info of TEMPLATES) {
      await chooseTemplate(page, info);
      await expect(page.getByTestId('template-chip')).toContainText(info.name);
      const tipLocator = page.getByTestId('template-tip');
      await expect
        .poll(
          async () => {
            const value = ((await tipLocator.textContent()) ?? '').trim();

            return value.length > 0 && value !== previousTip;
          },
          { message: `template tip should update for ${info.id}` },
        )
        .toBe(true);
      previousTip = ((await tipLocator.textContent()) ?? '').trim();
      expect(previousTip.length).toBeGreaterThan(0);
      await expect(
        page.getByTestId('overlay').locator(`svg[data-template="${info.id}"]`),
      ).toBeVisible();
    }
  });

  test('aspect 3:4 crop, burned guides, and golden-grid pixel mapping', async ({ page }) => {
    await startCamera(page);

    await openControls(page);
    const burnToggle = page.getByTestId('burn-toggle');
    await expect(burnToggle).toBeVisible();
    expect(await toggleIsOn(burnToggle)).toBe(false);
    await page.getByTestId('aspect-select').selectOption('3:4');
    await closeControls(page);

    await chooseTemplate(page, templateInfo('rule-of-thirds'));

    const svg = page.getByTestId('overlay').locator('svg[data-template="rule-of-thirds"]').first();
    await expect(svg).toBeVisible();
    await expect(svg).toHaveAttribute('data-aspect', '3:4');
    const box = parseViewBox(await svg.getAttribute('viewBox'));
    expect(box.width).toBeCloseTo(1000, 0);
    expect(box.height).toBeCloseTo(1000 / 0.75, 1);

    await captureAndWaitForPreview(page);
    await expect(page.getByTestId('burn-disclosure')).toBeHidden();
    await page.getByTestId('retake-photo').click();
    await expect(page.getByTestId('preview-sheet')).toBeHidden();
    await waitForVideoReady(page);

    await openControls(page);
    await setToggle(burnToggle, true);
    await closeControls(page);

    const previewImage = await captureAndWaitForPreview(page);
    await expect(page.getByTestId('burn-disclosure')).toBeVisible();

    const dims = await previewImage.evaluate((el) => {
      const img = el instanceof HTMLImageElement ? el : el.querySelector('img');

      if (!img) throw new Error('Preview image element missing');

      return { width: img.naturalWidth, height: img.naturalHeight };
    });

    expect(dims.width).toBeGreaterThan(0);
    expect(dims.height).toBeGreaterThan(0);
    const ratio = dims.width / dims.height;
    expect(Math.abs(ratio - 0.75)).toBeLessThanOrEqual(0.75 * 0.02);

    const energy = await previewImage.evaluate((el) => {
      const img = el instanceof HTMLImageElement ? el : el.querySelector('img');

      if (!img) throw new Error('Preview image element missing');
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');

      if (!ctx) throw new Error('2D context unavailable');
      ctx.drawImage(img, 0, 0);
      const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);

      const luminance = (x: number, y: number): number => {
        const idx = (y * width + x) * 4;

        return (
          0.2126 * (data[idx] ?? 0) + 0.7152 * (data[idx + 1] ?? 0) + 0.0722 * (data[idx + 2] ?? 0)
        );
      };

      const columnMean = (y: number, start: number, end: number): number => {
        let total = 0;
        let count = 0;

        for (let x = start; x <= end; x += 1) {
          if (x < 0 || x >= width) continue;
          total += luminance(x, y);
          count += 1;
        }

        return count > 0 ? total / count : 0;
      };

      const bandEnergy = (fraction: number): number => {
        const center = Math.round(width * fraction);
        const half = Math.max(1, Math.round(width * 0.004));
        const offset = Math.max(4, Math.round(width * 0.03));
        let total = 0;

        for (let y = 0; y < height; y += 1) {
          const centerMean = columnMean(y, center - half, center + half);
          const leftMean = columnMean(y, center - offset - half, center - offset + half);
          const rightMean = columnMean(y, center + offset - half, center + offset + half);
          total += Math.abs(centerMean - (leftMean + rightMean) / 2);
        }

        return total / height;
      };

      return { line: bandEnergy(1 / 3), control: bandEnergy(0.45), width, height };
    });

    expect(energy.width).toBeGreaterThan(0);
    expect(energy.height).toBeGreaterThan(0);
    expect(energy.line).toBeGreaterThan(3);
    expect(energy.line).toBeGreaterThan(energy.control * 1.5);
  });

  test('opacity slider updates live and persists with template after reload', async ({ page }) => {
    await startCamera(page);
    await chooseTemplate(page, templateInfo('golden-ratio-grid'));

    await openControls(page);
    const slider = page.getByTestId('opacity-slider');
    await expect(slider).toBeVisible();
    expect(Number(await slider.getAttribute('min'))).toBe(15);
    expect(Number(await slider.getAttribute('max'))).toBe(100);
    const before = await readOverlayOpacity(page);
    await setRangeValue(slider, '80');
    await expect(slider).toHaveValue('80');
    await expect.poll(() => readOverlayOpacity(page)).toBeGreaterThan(before + 0.05);
    const after = await readOverlayOpacity(page);
    expect(after).toBeGreaterThan(0.7);
    await closeControls(page);

    await chooseTemplate(page, templateInfo('rule-of-thirds'));
    await expect
      .poll(async () => (await readStoredSettings(page))?.templateId)
      .toBe('rule-of-thirds');

    const stored = await readStoredSettings(page);

    expect(stored?.templateId).toBe('rule-of-thirds');
    expect(stored?.opacity ?? 0).toBeCloseTo(0.8, 1);

    await page.reload();
    await dismissOnboardingIfPresent(page);
    await page.getByTestId('allow-camera').click();
    await expect(page.getByTestId('viewfinder')).toBeVisible();
    await waitForVideoReady(page);

    await expect(page.getByTestId('template-chip')).toContainText('Rule of Thirds');
    await openControls(page);
    await expect(page.getByTestId('opacity-slider')).toHaveValue('80');
    const persistedOpacity = await readOverlayOpacity(page);
    expect(Math.abs(persistedOpacity - after)).toBeLessThan(0.05);
    await expect(
      page.getByTestId('overlay').locator('svg[data-template="rule-of-thirds"]'),
    ).toBeVisible();
  });

  test('unsupported torch and exposure controls are not rendered', async ({ page }) => {
    await startCamera(page);
    await openControls(page);

    const caps = await page.evaluate(() => {
      // oxlint-disable-next-line unicorn/consistent-function-scoping -- serialized into the browser
      const hasRange = (range: CapabilityRange | undefined): boolean => {
        if (!range) return false;
        const { min, max } = range;

        if (min === undefined || max === undefined) return false;

        return Number.isFinite(min) && Number.isFinite(max) && max > min;
      };

      const video = document.querySelector('[data-testid="viewfinder-video"]');
      const element = video instanceof HTMLVideoElement ? video : null;
      const stream = element?.srcObject instanceof MediaStream ? element.srcObject : null;
      const track = stream?.getVideoTracks()[0] ?? null;
      const capabilities = track && 'getCapabilities' in track ? track.getCapabilities() : null;
      // SAFETY: getCapabilities() returns the browser's extended capability dictionary; hasRange validates ranges and torch is compared strictly to true.
      const extended = capabilities as ExtendedTrackCapabilities | null;

      return {
        torch: extended?.torch === true,
        zoom: hasRange(extended?.zoom),
        exposure: hasRange(extended?.exposureCompensation),
      };
    });

    const torch = page.getByTestId('torch-toggle');

    if (caps.torch) {
      await expect(torch).toBeVisible();
      await expect(torch).toBeEnabled();
    } else {
      await expect(torch).toBeHidden();
    }

    const exposure = page.getByTestId('exposure-slider');

    if (caps.exposure) {
      await expect(exposure).toBeVisible();
      await expect(exposure).toBeEnabled();
    } else {
      await expect(exposure).toBeHidden();
    }

    const zoom = page.getByTestId('zoom-slider');

    if (await zoom.isVisible().catch(() => false)) {
      await expect(zoom).toBeEnabled();
    }
  });

  test('alternative paths: text guide, practice with photo, help sheet', async ({ page }) => {
    await gotoEntry(page);

    await page.getByTestId('text-guide-button').click();
    const textGuide = page.getByTestId('text-guide');
    await expect(textGuide).toBeVisible();

    for (const info of TEMPLATES) {
      await expect(textGuide).toContainText(info.name);
      await expect(textGuide).toContainText(info.tip);
    }

    const guideClose = page.locator('[data-testid="close-sheet"]:visible').first();

    if ((await guideClose.count()) > 0) {
      await guideClose.click();
    } else {
      await page.keyboard.press('Escape');
    }

    await expect(textGuide).toBeHidden();
    await expect(page.getByTestId('allow-camera')).toBeVisible();

    await expect(page.getByTestId('practice-photo-button')).toBeVisible();
    const input = page.getByTestId('practice-photo-input');

    if ((await input.count()) > 0) {
      const accept = (await input.getAttribute('accept')) ?? '';
      expect(accept).toContain('image');
      await input.setInputFiles(icon192Path);
    } else {
      const chooserPromise = page.waitForEvent('filechooser');
      await page.getByTestId('practice-photo-button').click();
      const chooser = await chooserPromise;
      await chooser.setFiles(icon192Path);
    }

    const practiceImage = page.getByTestId('practice-photo-image');
    await expect(practiceImage).toBeVisible();
    await expect
      .poll(async () =>
        practiceImage.evaluate((el) => {
          const img = el instanceof HTMLImageElement ? el : el.querySelector('img');

          return !!img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0;
        }),
      )
      .toBe(true);
    const practiceOverlay = page.getByTestId('practice-photo-overlay');
    await expect(practiceOverlay).toBeVisible();
    const practiceSvg = practiceOverlay.locator('svg').first();
    await expect(practiceSvg).toBeVisible();
    await expect(practiceSvg).toHaveAttribute('aria-hidden', 'true');
    expect(await practiceSvg.locator('line').count()).toBeGreaterThanOrEqual(4);

    await page.getByTestId('practice-photo-back').click();
    await expect(practiceImage).toBeHidden();
    await expect(page.getByTestId('allow-camera')).toBeVisible();

    const helpButton = page.getByTestId('help-button');
    await expect(helpButton).toBeVisible();
    await helpButton.click();
    const helpSheet = page.getByTestId('help-sheet');
    await expect(helpSheet).toBeVisible();
    await expect(helpSheet).toContainText('Photos and camera frames stay on-device');
    await page.keyboard.press('Escape');
    await expect(helpSheet).toBeHidden();
    await expect(helpButton).toBeFocused();
  });

  test('keyboard and accessibility smoke', async ({ page }) => {
    await gotoEntry(page);

    await page.evaluate(() => {
      const active = document.activeElement;

      if (active instanceof HTMLElement) active.blur();
    });
    const allow = page.getByTestId('allow-camera');
    let reachedAllow = false;

    for (let index = 0; index < 25; index += 1) {
      await page.keyboard.press('Tab');

      if (await allow.evaluate((el) => el === document.activeElement)) {
        reachedAllow = true;
        break;
      }
    }

    expect(reachedAllow).toBe(true);
    await expect(allow).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('viewfinder')).toBeVisible();
    await waitForVideoReady(page);

    const unnamedButtons = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const missing: string[] = [];

      for (const button of buttons) {
        const style = getComputedStyle(button);
        const rect = button.getBoundingClientRect();

        if (
          style.display === 'none' ||
          style.visibility === 'hidden' ||
          rect.width === 0 ||
          rect.height === 0
        ) {
          continue;
        }

        const ariaLabel = (button.getAttribute('aria-label') ?? '').trim();
        const text = (button.textContent ?? '').trim();
        const title = (button.getAttribute('title') ?? '').trim();
        const labelledBy = (button.getAttribute('aria-labelledby') ?? '').trim();

        const labelledText = labelledBy
          ? labelledBy
              .split(/\s+/)
              .map((id) => document.getElementById(id)?.textContent ?? '')
              .join(' ')
              .trim()
          : '';

        const imageAlt = (button.querySelector('img[alt]')?.getAttribute('alt') ?? '').trim();
        const name = ariaLabel || labelledText || text || title || imageAlt;

        if (!name) {
          missing.push(button.getAttribute('data-testid') ?? button.outerHTML.slice(0, 80));
        }
      }

      return missing;
    });

    expect(unnamedButtons).toEqual([]);

    const shutter = page.getByTestId('shutter');
    await expect(shutter).toHaveAccessibleName(/take photo/i);
    await page.evaluate(() => {
      const active = document.activeElement;

      if (active instanceof HTMLElement) active.blur();
    });
    let reachedShutter = false;

    for (let index = 0; index < 40; index += 1) {
      await page.keyboard.press('Tab');

      if (await shutter.evaluate((el) => el === document.activeElement)) {
        reachedShutter = true;
        break;
      }
    }

    expect(reachedShutter).toBe(true);
    await expect(shutter).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('preview-sheet')).toBeVisible();
    await page.getByTestId('retake-photo').click();
    await expect(page.getByTestId('preview-sheet')).toBeHidden();
    await waitForVideoReady(page);

    const chip = page.getByTestId('template-chip');
    await chip.click();
    const picker = page.getByTestId('template-picker');
    await expect(picker).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(picker).toBeHidden();
    await expect(chip).toBeFocused();

    const overlaySvg = page.getByTestId('overlay').locator('svg').first();
    await expect(overlaySvg).toHaveAttribute('aria-hidden', 'true');
    await expect(overlaySvg).toHaveAttribute('focusable', 'false');
  });
});

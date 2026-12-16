# Adiwarna

An offline, client-side-only camera composition PWA. Adiwarna overlays photography guides on a live viewfinder, gives a one-line beginner tip for each guide, and captures a clean JPEG locally — no backend, accounts, analytics, or telemetry.

## Overview

The product loop is:

1. Open the app and explicitly choose **Allow camera** (camera permission is never assumed to persist, especially in installed iOS web apps).
2. Frame the shot with the live, aspect-correct viewfinder and a composition guide overlaid.
3. Pick a template from the **Classic / Modern / Fun / People** picker, or read its tip and designated subject spots.
4. Optionally use device-supported controls such as torch, zoom, tap-to-focus, or exposure compensation, and configure overlay opacity, aspect ratio, and overlay burn-in.
5. Tap the shutter to open a local preview, then save the JPEG or share it through the Web Share API where the browser supports file sharing.
6. Retake, switch guides, or continue shooting — offline after the first installed load.

There is no application server and no upload path. Everything after the static assets load runs in the browser.

## Features

- **Live composition viewfinder** with aspect-correct overlays and a shared coordinate system for guides, preview, and the saved crop.
- **36 composition templates** in four categories, each with a short description, a one-line tip, and designated spots rendered from one template definition.
- **Aspect-aware guides** with selectable output aspects (`auto`, `1:1`, `4:5`, `3:4`, `4:3`, `16:9`, `9:16`); capture crops to the selected aspect so the saved photo matches the overlay.
- **Clean captures by default**, with an opt-in toggle to burn the overlay into the photo; the clean default is a JPEG with EXIF metadata stripped by canvas re-encoding.
- **Feature-gated camera controls**: torch, native or digital zoom, tap-to-focus attempts, and exposure compensation appear only when probed capabilities support them. Unsupported controls are omitted rather than shown as dead buttons.
- **Accessible primary chrome**: large shutter button, template chip, overlay show/hide toggle with `aria-pressed`, camera flip, dismissible tip card, help sheet, and keyboard-operable dialogs.
- **Alternative paths without live camera**: a text guide listing every template and tip, and a local "practice with a photo" mode that overlays guides on an image chosen from the device. The chosen image is never uploaded.
- **Static-first camera errors**: plain-language recovery for denied, missing, busy, and insecure-context cases, with retry.
- **Installable offline PWA** with a precached app shell, hashed assets, manifest, icons, and bundled template data.
- **Prompted updates**: a waiting service worker is never swapped mid-camera; the app shows a non-blocking update prompt so the user chooses when to reload.

## Privacy

**No application server, database, upload endpoint, analytics, or telemetry. Photos and camera frames stay on-device. Cloudflare, as static host, processes standard request metadata (IP, user-agent, URL) under its own privacy policy.**

Additional details:

- Capture stays in browser memory; saving uses a local download or the browser's Web Share sheet. An optional local IndexedDB gallery, if present, remains on the device.
- The app makes no runtime requests to external hosts. There are no remote fonts, CDN scripts, analytics beacons, remote images, or error reporters; the Content Security Policy restricts sources to `'self'` (plus `data:`/`blob:` image and media sources needed locally).
- Captured JPEGs are re-encoded through canvas, so EXIF metadata such as GPS and device details is not written.
- The static host/CDN still sees standard HTTP request metadata. We do not claim that zero data ever touches a server.

## Browser support

Adiwarna implements a universal baseline plus runtime capability probing. Exact results depend on the device, browser, OS version, and webcam.

| Feature                          | API                                                                | Chrome Android                  | iOS Safari                                                 | Desktop                       | Behaviour / fallback                                                                                                |
| -------------------------------- | ------------------------------------------------------------------ | ------------------------------- | ---------------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Camera stream                    | `getUserMedia`                                                     | Yes over HTTPS                  | Yes; Home Screen standalone since iOS 13.4                 | Yes                           | Secure context required; explicit Allow camera screen                                                               |
| Resolution                       | `width` / `height` / `frameRate` ideal constraints                 | Device-dependent, often capped  | Device-dependent, often capped                             | Webcam-dependent              | Read actual negotiated size from `getSettings()` / `videoWidth`; preview asks 1080p60, then 720p30, then bare video |
| Aspect, frame rate, facing mode  | `getUserMedia` constraints (`ideal`)                               | Best-effort                     | Best-effort                                                | Best-effort                   | Recompute layout from actual dimensions                                                                             |
| Torch (flash)                    | `capabilities.torch` + advanced constraint                         | Common on rear cameras          | Supported in WebKit; reported working on some iOS versions | Rare                          | Button shown only when `capabilities.torch === true`; hide/explain on failure                                       |
| Zoom                             | `capabilities.zoom` + advanced constraint                          | Common, device-dependent        | Works on some iPhone models                                | Rare                          | Native slider when supported; otherwise digital crop applied consistently to preview and capture                    |
| Tap-to-focus                     | `focusMode` / `pointsOfInterest` via advanced constraints          | Often exposed, device-dependent | Constraints may resolve but have no effect on iOS          | Rare                          | Attempt only when supported; reticle only when applied, otherwise auto-focus hint                                   |
| Exposure compensation            | `capabilities.exposureCompensation`                                | Sometimes                       | Unreliable                                                 | Rare                          | Slider only when advertised and reflected by `getSettings()`; otherwise omitted                                     |
| Manual focus, white balance, ISO | `focusDistance`, `whiteBalanceMode`, `iso`                         | Rare/device                     | No reliable support                                        | Rare                          | No UI in v1                                                                                                         |
| Full-resolution still            | `ImageCapture.takePhoto()`                                         | Chrome 59+                      | Safari 18.4+                                               | Chrome / Safari 18.4+         | Guarded by feature detection and try/catch; canvas frame fallback                                                   |
| Frame callback                   | `video.requestVideoFrameCallback`                                  | Chrome 83+                      | Safari 15.4+                                               | Chrome 83+, Safari 15.4+      | `requestAnimationFrame` / `loadeddata` fallback                                                                     |
| Screen wake lock                 | `navigator.wakeLock.request('screen')`                             | Chrome/Edge 84+                 | iOS Safari 16.4+; Home Screen 18.4+                        | Chrome/Edge 84+, Firefox 126+ | Feature-detected; re-acquired on visibility change; never blocks camera start                                       |
| Permission query                 | `navigator.permissions.query({ name: 'camera' })`                  | Chrome 64+                      | Safari 16+                                                 | Chrome 64+, Safari 16+        | try/catch, then call `getUserMedia` directly                                                                        |
| Standalone detection             | `matchMedia('(display-mode: standalone)')`, `navigator.standalone` | Yes                             | Use `navigator.standalone`                                 | Yes                           | Install hint when not standalone                                                                                    |
| Web Share files                  | `navigator.canShare({ files })`                                    | Yes where supported             | Feature-detected                                           | Partial                       | Keep local download fallback always                                                                                 |

Honest limitations:

- **No HDR control** and no HDR verification — web camera APIs do not expose HDR capture settings. HDR is whatever the native camera pipeline does.
- **No 4K preview request or exact-resolution guarantee** — the live preview asks for 1080p at 60fps, then 720p at 30fps, then bare video. Constraints are best-effort; the UI reports actual negotiated dimensions, and full-res `ImageCapture.takePhoto()` remains the preferred still path when available.
- **No manual focus, RAW, ProRAW, DNG, or HEIC capture** — these are not v1 capabilities.
- **EXIF is stripped** by canvas re-encoding; GPS is not written.
- **Torch only appears where `capabilities.torch` is true**, not on every device or browser.
- **Tap-to-focus may resolve with no effect on iOS**; the app checks capability and effect and falls back to an auto-focus hint.
- Full-res `takePhoto()` output MIME and metadata behaviour on iOS is normalized by decoding and re-encoding to JPEG when needed.

## Getting started

Toolchain versions are pinned in `mise.toml` (Node, Bun, wrangler, gh). Install them and project dependencies:

```sh
mise install
mise run setup
```

Development and verification commands:

```sh
mise run dev        # Vite dev server
mise run check      # svelte-check + oxlint (typecheck/lint)
mise run lint       # oxlint only (includes vendored anti-slop rules)
mise run test       # Vitest unit tests
mise run build      # production build into dist/
mise run audit      # bun audit --audit-level=high
mise run ci         # audit + check + unit + build
bun run test:e2e    # Playwright E2E against a production preview server
bun run format      # Prettier formatting only (not lint)
bun run format:check
```

Linting is Oxlint only; Prettier is used for formatting, never as a linter. The Oxlint config enables strict categories plus the vendored anti-slop rules from `dmmulroy/anti-slop` (provenance in `tools/oxlint/anti-slop/UPSTREAM.md`).

For Playwright E2E locally, install Chromium once if it is not already present:

```sh
bun run e2e:install
```

The E2E config starts `bun run build && bun run preview -- --host 127.0.0.1` on `http://127.0.0.1:4173` and drives Chromium with a fake camera device.

## PWA and offline behaviour

- **Full precache**: `vite-plugin-pwa` (Workbox `generateSW`) precaches `index.html`, hashed JS/CSS assets, `manifest.webmanifest`, icons, favicon, and the bundled template/tip data in JavaScript. Navigations fall back to the cached `index.html`; hashed assets are immutable and cache-first.
- **No runtime network dependency**: the production build makes no external requests. The generated service worker does not cache user photos; captures stay in memory or move to local storage explicitly.
- **Prompted updates only**: registration is manual in `src/lib/pwa.ts` with `updateViaCache: 'none'`. The build sets `skipWaiting: false` and `clientsClaim: false`. A new worker waits; the UI shows a non-blocking "New version available — Reload" prompt and only activates the waiting worker when the user asks. The service worker is never swapped automatically during a camera stream.
- **Settings persistence**: template, overlay visibility, opacity, aspect, coach mode, onboarding-seen, burn-in, and save-mirrored preferences are stored in `localStorage` as non-sensitive UI state. Storage can be cleared by the browser or user; settings are not backed up or synced.
- **Optional local gallery caveat**: if the local gallery is used, captures live in IndexedDB on the device only. Storage can be evicted under pressure or cleared by the user, and iOS Safari/ITP or installed Home Screen web apps have isolated storage. Use local download/share for photos that matter; do not assume photos survive clearing site data or storage pressure.
- **iOS caveats**: installed Home Screen apps have isolated storage from the Safari tab, and WebKit may re-prompt for camera permission or fail to start the camera in standalone mode on some iOS versions. Adiwarna keeps an explicit camera entry screen each session and suggests trying Safari if the installed app cannot start the camera. The app keeps the camera on one route/view and avoids hash-router navigation while streaming.

## Composition templates

Templates are static TypeScript data validated against a JSON Schema at test time. The same definition renders the live overlay, picker thumbnail, text guide, practice overlay, and optional burned-in export.

### Classic

- **Rule of Thirds** — 2 vertical + 2 horizontal lines at 1/3 and 2/3, plus 4 crossing spots. Put the subject's eyes or main edge on a crossing; keep the horizon on a line.
- **Golden Ratio Grid (Phi)** — lines at 0.382 / 0.618 and 4 spots. Like thirds, but closer to center for calm layered scenes.
- **Golden Spiral** — nested golden-rectangle arcs with an eye at about 0.276 from the tight corner; supports four rotations and two chiralities. Put the action at the spiral eye.
- **Golden Triangle** — corner-to-corner diagonal plus two perpendiculars; 2 foot spots and a large-triangle subject area.
- **Diagonal Method** — corner diagonals and 45° lines; put the one precise detail on a diagonal.
- **Centered Symmetry** — center axes and target ring for scenes whose halves actually mirror.
- **Leading Lines** — vanishing-point spot and radial guides; align real scene edges and place the subject where lines meet.
- **Framing (Frame Within Frame)** — inset opening around 10–12% with a shaded outer band; use doorways, windows, arches, or branches.
- **Fill the Frame** — tight inset and a large subject zone; move closer until one shape owns the frame.
- **Rule of Odds** — three slots around u ≈ 0.2 / 0.5 / 0.8 with the center emphasized; group 3, 5, or 7 similar things.
- **Negative Space** — small subject spot at a thirds crossing plus a large `keep-empty` zone and caption box.
- **Balance** — center axis with two diagonally opposed weight zones; counterweight a large subject with a smaller/lighter element.
- **Horizon Placement** — horizon choices at v = 1/3 and 2/3 with sky/ground labels; avoid splitting the frame in half by default.

### Modern

- **Reels / TikTok Safe Frame** (9:16) — shaded top (~14%), bottom (~35%), and side (~6%) bands around a derived clear box. Keep faces and captions in the middle band; the bands are derived guidance, not a platform specification.
- **4:5 Feed / 3:4 Crop Safe** — a highlighted 4:5 inner crop box inside a 3:4 or 9:16 viewfinder so a shot posts cleanly in either crop.
- **0.5× Wide Selfie** — upper-center face spot, arm's-length edge marks, and a bottom clearance band.
- **Photo Dump Film Border** — inner safe margin (~8–10%) and optional 4:5 crop marks; border is added outside the safe area later.

### Fun / scenario

- **Pet Eye-Level** — low horizon around v ≈ 0.65, eye-level spot near (0.5, 0.38), and body-crop guide. Get down to pet eye height.
- **Mountain / Sky Split (Sunset Rule)** — horizon at v = 1/3 or 2/3 with a sun/peak spot at a crossing and sky/ground labels.
- **Food 45° Plate** — centered plate ring, 45° diagonal guide, and edge clearance marks. Shoot from 45° above with some table showing.
- **Group Photo Head Arc** — shallow head arc around v ≈ 0.32 with 3/5/7 head circles, an eye-line guide, and bottom body margin.

### People / portrait

- **Eye-Level Headshot** — eye-line, head oval, and shoulder-crop guide for a head-and-shoulders portrait. Raise the phone to eye level, put the eyes on the upper third, leave a small gap above the hair, and crop at mid-chest — never through the neck or chin.
- **Look Room (Lead Room)** — face on one third with open space in the direction of the gaze. For a three-quarter or profile view, put the face on the left third, mirror it for the look direction, and keep more space in front of the nose than behind the head.
- **3/4 Turn & Jawline** — angled shoulder line and face guide for a 3/4 body turn with a relaxed jawline. Turn the body 30–45° away, bring the face back toward the camera so both eyes show, and lower the chin slightly — never tilt it up.
- **Hands With Purpose** — hand-target spots and an elbow-out line for relaxed hand placement. Give the hands a job at the hair, collarbone, hip, or pocket, keep the elbow slightly out, show the side of the hand, and never press a palm into the cheek.
- **Weight Shift S-Curve** — full-body guide for shifting weight onto one leg, offsetting the hips, and relaxing the front knee. Put weight on the back leg, soften the front knee, shift one hip out, angle the shoulders, and leave space above the hair and below the shoes.
- **Wall Lean** — wall or railing line as support for a relaxed lean with one leg taking the weight. Lean the back or one shoulder lightly against the wall, give one hand a job, and keep a little space between the body and the wall.
- **Seated Edge Lean** — seated guide for the front edge of a chair, a slight forward lean, and legs angled to one side. Sit near the front edge, lean the chest slightly forward from the waist, rest hands or elbows on the knees or lap, and angle the legs to one side.
- **Look Back Over Shoulder** — over-the-shoulder pose with a tall spine line, leading-shoulder cue, and waist-up crop. Keep the spine tall, turn the head back over the leading shoulder, keep the hands loose, and watch for neck creases.
- **Walking Candid** — mid-stride guide with foot placement, natural arm swing, and full-body margins. Walk slowly toward the camera doing something natural, shooting mid-stride with the whole body inside the frame.
- **Window Light at 45°** — 45° side-light guide with a face turned toward the window and a fill hint on the shadow side. Put the subject about a metre from a large window at 45°, turn the nose slightly toward the light, soften with a sheer curtain, and bounce light with a white wall.
- **Golden Hour Backlight** — low sun behind the subject, a rim-light arc, and a face-exposure target. Put the low golden-hour sun behind her or one shoulder, tap the face and lower exposure until skin keeps detail, and turn toward a bright wall or open sky if the face goes too dark.
- **Clean Background Halo** — clean halo around the head and shoulders with a separation cue. Step forward from the background and keep what sits behind the head plain and contrasting — shift the angle if a pole, bright patch, or strong line touches the outline.
- **Step Back & Zoom (2×–3×)** — phone-portrait framing for stepping back with 2×–3× zoom and flattering head proportions. Back up and zoom instead of leaning in at 0.5× or 1×; aim for the head and hair to fill about a third to half of the frame height, keep both eyes sharp, and leave a little space around the hair.
- **Joint-Safe Crop** — safe crop lines and joint-warning marks for waist-up, mid-thigh, and full-body portrait crops. Crop between joints at mid-chest, waist, or mid-thigh; keep the chin, ears, and whole hands in frame, and watch wrists, elbows, knees, and ankles at the edges.
- **Midday Open Shade** — open-shade edge, bright-side target, and face guide to avoid harsh overhead light. At midday, move just inside the edge of open shade with no leaf shadows on the face, turn her toward the bright open side, and turn off nearby room lights.

### Aspect-aware geometry

Golden triangle and golden spiral layers are computed from the effective output aspect ratio `a = W/H`, not hand-authored per ratio:

- **Golden Triangle**: for the frame aspect `a`, the perpendicular feet sit at `(t, t)` and `(1 - t, 1 - t)` where `t = a² / (a² + 1)`. For a 4:3 frame that gives feet at 0.36 / 0.64; for 3:4 the construction swaps corner origin (0.64 / 0.36).
- **Golden Spiral**: satisfied arcs are derived in output pixel space for aspect `a`, then written as pre-corrected normalized path commands; the spiral eye sits about 0.276 of the frame width/height from the tight corner and supports four corners × two chiralities.

Other templates use normalized coordinates and optional aspect variants. Changing the output aspect updates the SVG `viewBox` (`0 0 1000 (1000 / a)`), the overlay geometry, and the capture crop together.

## Testing gates

1. **Unit tests (Vitest)**: template schema validation for all 36 templates (unique ids, categories, required fields), geometry checks (thirds, phi, golden triangle feet, spiral eye), SVG renderer structure and aspect variants, capability-gating and capture fallback logic, and settings/gallery storage helpers.
2. **E2E tests (Playwright Chromium, fake camera)**:
   - Chromium is launched with `--use-fake-device-for-media-stream`, `--use-fake-ui-for-media-stream`, and `--use-file-for-fake-video-capture=tests/fixtures/camera.y4m`.
   - The camera spec covers camera start, overlay structure and toggle, all 36 templates, 3:4 crop and burned-guide pixel mapping, opacity persistence, capture preview/download/retake, unsupported control gating, text guide, practice photo, help, and keyboard accessibility.
   - The offline/PWA spec verifies built artifacts, manifest icons, precache completeness, no automatic `skipWaiting`/`clientsClaim`, bundled template ids, network guard, offline reload + capture, and no auto-reload/update banner on fresh load.
   - The headers spec serves `dist/` with parsed `public/_headers` rules and checks CSP, Permissions-Policy, HSTS, framing/opener/resource policies, `no-cache` for `/`/`/index.html`/`/sw.js`, and immutable caching for `/assets/*`.
   - **What the fake camera cannot cover**: real hardware capture quality, actual device resolution, torch/flash hardware, native zoom/focus/exposure behavior, lens switching, orientation changes on devices, iOS permission prompts and standalone storage isolation, platform share sheets, real Web Share support, or installed-PWA behavior on Android/iOS. Those require the manual device checklist below.
3. **Static checks**: `mise run check` runs `svelte-check` and `oxlint --deny-warnings`; `mise run audit` runs `bun audit --audit-level=high`; `mise run build` produces the production bundle. Oxlint is the only linter (Prettier handles formatting only).

## Deployment

Adiwarna deploys as static files to **Cloudflare Workers Static Assets** with no Worker script. `wrangler.jsonc` contains only `assets.directory` (`./dist`) and `not_found_handling: "single-page-application"`; there is no `main`, server code, or binding.

- **CI**: `.github/workflows/ci.yml` runs on pull requests and pushes to `main` with deny-by-default permissions and a single `contents: read` job: pinned-SHA checkout with `persist-credentials: false`, pinned mise `2026.12.8` with cache disabled, `bun install --frozen-lockfile --ignore-scripts`, `bun audit --audit-level=high`, check, unit tests, build, Chromium install, and E2E. Job timeout and concurrency limits bound untrusted PR work.
- **Deploy**: `.github/workflows/deploy.yml` runs on pushes to `main` after its verify job runs the same gates; the `deploy` job is attached to the protected `production` environment, rebuilds `dist/`, and deploys with pinned-SHA `cloudflare/wrangler-action` (`v4.1.3`, `wranglerVersion: "4.173.1"`, `WRANGLER_SEND_METRICS=false`).
- **Dependency updates**: `.github/dependabot.yml` opens grouped weekly updates for Bun dependencies and GitHub Actions.

Repository secrets are created by the repository owner (never committed). Prefer environment-scoped secrets on the `production` environment; use `gh secret set` with its interactive prompt or stdin so values do not land in shell history:

```sh
gh secret set CLOUDFLARE_API_TOKEN --env production   # paste the token at the prompt / stdin
gh secret set CLOUDFLARE_ACCOUNT_ID --env production
gh secret list --env production
```

Repository-level secrets also work, but environment scope keeps them out of other jobs. The Cloudflare API token needs permission to deploy Workers Static Assets (start with "Workers Scripts: Edit" plus account read; exact minimal labels were not independently verified — adjust if deploy returns auth errors). The account ID is required by the action.

### Public repository hardening checklist

These repository settings cannot be committed as files; enable them in GitHub after creating the repository:

- **Branch protection on `main`**: require pull requests and the CI `Verify` status check, block force pushes and deletions, and restrict who can push.
- **`production` environment**: require reviewer approval, restrict deployment branches to `main`, and store the Cloudflare secrets there.
- **Actions policy**: set the default `GITHUB_TOKEN` to read-only and disable "Allow GitHub Actions to create and approve pull requests". If restricting allowed actions, allow at least `actions/checkout`, `jdx/mise-action`, and `cloudflare/wrangler-action` — all workflows reference them by full commit SHA.
- **Fork PR approvals**: require approval for outside collaborators/all PR authors before workflows run on fork PRs. Pull request jobs receive no repository secrets.
- **Security features**: enable Dependabot alerts and security updates, secret scanning with push protection, and private vulnerability reporting (see `SECURITY.md`).
- **Workflow invariants**: no `pull_request_target`, no secrets in PR jobs, SHA-pinned third-party actions, per-job least-privilege permissions, no persisted checkout credentials, frozen lockfile with `--ignore-scripts`, dependency audit in CI, and job timeouts/concurrency.

Notes:

- Production is served at `https://adiwarna.ditwrd.dev` via the `routes` entry (`pattern: "adiwarna.ditwrd.dev"`, `custom_domain: true`) in `wrangler.jsonc`. Custom domains require an active Cloudflare zone for `ditwrd.dev` and a hostname without an existing CNAME; Cloudflare creates the DNS record and certificate on deploy. With this route configured, Wrangler disables the `*.workers.dev` route; the previous `workers.dev` URL returns 404.
- If Workers Static Assets hits a blocker, Cloudflare Pages is a valid fallback with the same static output and `_headers` syntax: `wrangler pages deploy dist --project-name=adiwarna`.
- After a deploy, verify the live URL's headers with `curl -I https://adiwarna.ditwrd.dev` (CSP, Permissions-Policy, cache headers on `/sw.js` and `/assets/*`) and verify install/offline behavior on a real phone.

## Manual device smoke test checklist

These checks are **required before calling a release done** because the fake-camera E2E suite cannot exercise real hardware, permissions, or installed-PWA behavior. No device results have been recorded for this repo build yet.

**Status: Not yet performed in this repo build.**

| Device / OS / Browser                   | Negotiated resolution | Capabilities observed | Offline reload    | Notes                                                                                   |
| --------------------------------------- | --------------------- | --------------------- | ----------------- | --------------------------------------------------------------------------------------- |
| Android phone, Chrome — browser tab     | Not yet performed     | Not yet performed     | Not yet performed | Record actual resolution, torch/zoom/tap-to-focus/exposure behavior, save/share         |
| Android phone, Chrome — installed PWA   | Not yet performed     | Not yet performed     | Not yet performed | Check airplane-mode offline reload, standalone launch, save/share                       |
| iPhone, iOS Safari — browser tab        | Not yet performed     | Not yet performed     | Not yet performed | Check permission flow, capture, save/share fallback, orientation change while streaming |
| iPhone, iOS Safari — Add to Home Screen | Not yet performed     | Not yet performed     | Not yet performed | Expect possible camera re-prompt in standalone; check wake lock, storage isolation      |
| Desktop Chromium with webcam            | Not yet performed     | Not yet performed     | Not yet performed | Basic viewfinder, capture/download, secure-context HTTPS behavior                       |

For each row record the actual negotiated pixel dimensions from the app, which controls appeared (torch, zoom, exposure, focus behavior), whether offline reload works in airplane mode, and any device-specific issues. Do not assume 4K capture, HDR control, universal torch, or working manual focus.

## License

MIT — see [LICENSE](LICENSE).

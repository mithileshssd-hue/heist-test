# HEIST — Phase 6A: Character & Video Animation Root Cause Report

**STATUS: BLOCKED BY MISSING MEDIA ASSETS**

Per Phase 6A Task 8 completion criteria, this corrective phase **cannot** be marked complete for live visual output because zero authorized original character images or genuine motion videos exist on disk in `public/assets/characters/`, and zero approved KPRIET photographs exist in `public/assets/environments/`. Generic AI faces, silhouettes, cartoons, and Playwright screen recordings were strictly **not** substituted, and manifest permission checks were **not** bypassed.

---

## 1. Root Cause Analysis (Live Website & Repository Audit)

### A. Primary Cause: Missing Media Files & Pending Permissions (Not a Permission Bug)
1. **`public/assets/characters/`** contains **only** `asset-manifest.json`. Zero character folders (`professor/`, `tokyo/`, `berlin/`, `rio/`, `nairobi/`), zero `.png`/`.webp`/`.avif` portraits or cutouts, and zero `.mp4`/`.webm` motion clips exist in the repository.
2. **`public/assets/characters/asset-manifest.json`** accurately enforces `status: "authorized-source-assets-pending"` and `permissionStatus: "pending"`, `approvedPurposes: []` for all five characters.
3. **`public/assets/environments/`** contains **only** `environment-manifest.json` (`status: "approved-kpriet-photography-pending"`) and `README.md`. Only `src/assets/cinematic-campus.png` (`1536×1024`) exists as an atmospheric placeholder.
4. **`public/assets/models/`** contains **only** `README.md` (zero `.glb`/`.gltf` files).
5. **Live DOM Audit (`http://localhost:8443/?screen=home`):** `15 / 15` rendered `[data-character]` slots report `data-asset-state="pending"` (`0` ready slots, `0` rendered `<video>` elements).

### B. Actual Pipeline & Rendering Bugs Found and Fixed in Phase 6A
Even if authorized media files had been dropped in before Phase 6A, four real code/rendering defects prevented proper playback and framing:

1. **GSAP `onUpdate` Video Seek Loop (`src/animations/timelines.ts`) — CRITICAL BUG FIXED:**
   - `createIntroMasterTimeline` previously forced `video.currentTime = tl.time() % video.duration` on every animation frame whenever `Math.abs(...) > 0.25`. On multi-second timelines or streams where `readyState` drops to `1` during seek, this triggered continuous seeking every frame, freezing `<video>` at `readyState: 1` and `currentTime: 0`.
   - **Fix:** Removed per-frame `currentTime` overwrites during playback so native HTML5 decoding advances smoothly (`readyState: 4`, `currentTime` advancing), while resetting `currentTime = 0` cleanly on `replay()` and wiring external `paused={!playing}` state to `CharacterSlot`.
2. **Academic Chapters Never Requested Motion Media (`src/scenes/MissionChaptersSection.tsx`) — FIXED:**
   - `MissionChaptersSection` hardcoded `purpose="cutouts"`, meaning `motion/academic` videos would never have been loaded even if supplied.
   - **Fix:** Updated chapters to request `purpose={reducedMotion ? "cutouts" : "motion/academic"}` with `fallbackPurpose="cutouts"` so motion plays automatically when approved, falling back cleanly to still cutouts or placeholders.
3. **WebM-Only Probe, Missing MP4 & Missing Poster/Readiness Tracking (`src/services/characterAssets.ts`, `src/components/ui/CharacterSlot.tsx`) — FIXED:**
   - Added dual `.webm` + `.mp4` support (`motionSrc` + `motionMp4Src` via `<source>` tags), explicit `manifest.assets` filename override support, automatic still `poster` resolution from `cutouts`/`full-body`/`portraits`, `onLoadedData`/`onTimeUpdate` readiness tracking (`data-video-ready`, `data-video-width`, `data-video-height`, `data-video-time`), `paused` prop sync, and `<source>` memory cleanup on unmount.
4. **Full-Body / 16:9 Video Horizontal Cropping (`src/styles/base.css`) — FIXED:**
   - `.character-media img, .character-media video` previously used `object-fit: cover; object-position: top center;` globally, which crops arms/shoulders on `2400×3200` transparent cutouts and `3840×2160` walk/academic videos inside tall containers.
   - **Fix:** `.hero-character`, `.intro-person`, and `.mission-character` now use `object-fit: contain; object-position: bottom center;`, while portraits (`.crew-card`, `.evidence`) retain `cover`.
5. **9-Beat Entrance Coverage (`src/data/heist.ts`, `src/scenes/IntroEntranceScene.tsx`):**
   - Expanded `introScenes` to all 9 requested beats (`campus` → `title` → `professor` → `tokyo` → `berlin` → `rio` → `nairobi` → `walk` → `arrival` → Planning Room).

---

## 2. Pipeline Verification Results (After Final Edit)

- **Format, TypeScript & Build:** `pnpm exec oxfmt --check src` (`exit 0`), `pnpm exec tsc --noEmit` (`exit 0`), `pnpm run build` (`exit 0`, 52 modules built in `311ms`).
- **Live Unmodified Site (`http://localhost:8443/`):** `0` console errors, `0` page errors, `0` horizontal overflow across all 6 viewports (`1920×1080`, `1440×900`, `1366×768`, `768×1024`, `390×844`, `360×800`), all 9 entrance beats verified (`campus`, `title`, `professor`, `tokyo`, `berlin`, `rio`, `nairobi`, `walk`, `arrival`), and `15/15` slots honestly in `pending` state.
- **In-Memory `<video>` Pipeline Verification (Playwright route mock with valid `1280×800` WebM + PNG poster, zero disk files modified):**
  - Intro `walk` beat: `videoFound: true`, `readyState: 4`, `videoWidth: 1280`, `videoHeight: 800`, `posterPresent: true`, `slotVideoReady: "true"`, `paused: false`, `currentTime: 1.4997`
  - Pause/Resume controls: `pausedState: true`, `resumedState: { paused: false, currentTime: 2.0852 }`
  - Academic Chapter (`#mission-professor`): `readyState: 4`, `videoWidth: 1280`, `paused: false`, `currentTime: 0.5109`
  - Off-screen `IntersectionObserver`: `chapterVideoPausedOffscreen: true`

---

## 3. Exact Missing Media Files Required to Unblock

Place the authorized files below into `public/assets/characters/` and `public/assets/environments/`, then set `status: "approved"` and per-character `permissionStatus: "approved"` + `licenseRef` + `approvedPurposes` in `public/assets/characters/asset-manifest.json` and `public/assets/environments/environment-manifest.json`.

### A. Mandatory Per-Character Files (`{char}` = `professor`, `tokyo`, `berlin`, `rio`, `nairobi`)

| Folder (`public/assets/characters/{char}/...`) | Exact Filename(s) | Format | Required Dimensions |
|---|---|---|---|
| `portraits/` | `{char}_portraits_neutral_front_v01.webp` (`.avif` / `.png` fallback) | Transparent/Portrait WebP/AVIF/PNG | `1600 × 2000` (mobile `_mobile.webp`: `800 × 1000`) |
| `full-body/` | `{char}_full-body_neutral_front_v01.webp` (`.avif` / `.png`) | Transparent PNG/WebP/AVIF | `2400 × 3200` (mobile `_mobile.webp`: `1080 × 1440`) |
| `cutouts/` | `{char}_cutouts_{start\|action\|resolve}_3q_v01.webp` (`.png`) | Transparent PNG/WebP/AVIF | `2400 × 3200` (clean alpha, full hands & shoes) |
| `motion/walk/` | `{char}_motion-walk_neutral_front_v01.webm` and/or `.mp4` | WebM (VP9/AV1 alpha) and/or H.264/HEVC MP4 | `3840 × 2160`, 25fps, 5–7s (mobile `_mobile.webm`/`.mp4`: `1280 × 720`) |
| `motion/idle/` | `{char}_motion-idle_neutral_front_v01.webm` and/or `.mp4` | WebM alpha / MP4 | `2160 × 2160`, 25fps, 4–6s seamless loop |
| `motion/academic/` | `{char}_motion-academic_{start\|action\|resolve}_3q_v01.webm` / `.mp4` | WebM alpha / MP4 | `3840 × 2160`, 25fps, matched to each character's assigned event |

*(Alternatively, custom filenames may be placed inside each character folder and mapped directly via `manifest.assets[character][purpose]` in `public/assets/characters/asset-manifest.json`.)*

### B. Approved Campus & Venue Environment Files (`public/assets/environments/`)

| Exact Filename | Format | Dimensions |
|---|---|---|
| `kpriet-campus-wide-4k.avif` | AVIF / WebP | `3840 × 2160` |
| `kpriet-campus-mid-4k.webp` | WebP | `3840 × 2160` |
| `kpriet-campus-foreground-4k.webp` | Transparent WebP | `3840 × 2160` |
| `kpriet-campus-contact-shadow.png` | Transparent 16-bit PNG | `3840 × 2160` |
| `kpriet-campus-mobile-2k.avif` | AVIF / WebP | `2160 × 2700` |
| `paper-presentation-room-4k.avif` | AVIF / WebP | `3840 × 2160` |
| `coding-lab-4k.avif` | AVIF / WebP | `3840 × 2160` |
| `technical-quiz-hall-4k.avif` | AVIF / WebP | `3840 × 2160` |
| `hackathon-lab-4k.avif` | AVIF / WebP | `3840 × 2160` |
| `project-expo-floor-4k.avif` | AVIF / WebP | `3840 × 2160` |

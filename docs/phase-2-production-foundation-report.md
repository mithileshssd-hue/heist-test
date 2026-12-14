# HEIST — Phase 2 Production Foundation Report

## 1. Actual Source Architecture

The monolithic Figma Make Version 4 prototype (`src/App.tsx`) has been incrementally refactored into a modular React 19 + TypeScript + Vite 8 + Tailwind CSS v4 frontend architecture while preserving every frozen layout, interaction, and query-based review route (`?screen=intro|planning|home|mission-*|events|register&step=0..4|pass|participant|admin`):

- **Entry & Router Shell:** `src/main.tsx`, `src/App.tsx`
- **Domain Types & Data:** `src/types/heist.ts`, `src/data/heist.ts`
- **Services:**
  - `src/services/characterAssets.ts`: manifest-backed character asset loader (`loadCharacterManifest`, `buildCharacterAssetPaths`, `resolveCharacterAsset`, `normalizeCharacterId`)
  - `src/services/eventService.ts`: typed filtering & chapter lookup (`filterEvents`, `getCrewChapters`, `getAllEvents`)
- **Hooks:**
  - `src/hooks/useQueryRoute.ts`: query-string route initialization (`?screen=...&step=...`) and view/intro state transitions
  - `src/hooks/useReducedMotion.ts`: reactive `(prefers-reduced-motion: reduce)` listener
  - `src/hooks/useCharacterAsset.ts`: async character asset resolution hook
- **Animation Modules:**
  - `src/animations/gsapConfig.ts`: single-registration GSAP + `ScrollTrigger` setup and motion media-query breakpoints
  - `src/animations/timelines.ts`: React 19 StrictMode-safe `gsap.context` + `gsap.matchMedia` controllers (`mountHeroAnimations`, `mountIntroCameraTimeline`, `mountPlanningBoardTimeline`, `mountMissionChapterAnimations`, `mountVaultEntranceAnimation`, `mountPassRevealAnimation`)
- **UI & Layout Components:**
  - `src/components/ui/`: `Button.tsx`, `CharacterSlot.tsx`, `Eyebrow.tsx`, `Icon.tsx`, `SectionTitle.tsx`
  - `src/components/layout/`: `Navigation.tsx`, `Footer.tsx`
- **Cinematic Scenes:**
  - `src/scenes/IntroEntranceScene.tsx`
  - `src/scenes/PlanningRoomScene.tsx`
  - `src/scenes/MissionChaptersSection.tsx`
- **Pages:**
  - `src/pages/HomePage.tsx`
  - `src/pages/EventsPage.tsx`
  - `src/pages/RegisterVaultPage.tsx`
  - `src/pages/PassPage.tsx`
  - `src/pages/DashboardPage.tsx`
- **Modular Feature Styles (`src/index.css` entrypoint):**
  - `src/styles/base.css`: design tokens, `@layer base`, buttons, eyebrows, sections, `.character-placeholder`, `.character-media`
  - `src/styles/intro.css`: opening campus sequence, planning room, `.evidence-network`, `.evidence-thread-path`
  - `src/styles/home.css`: navigation, hero ensemble composition, countdown, about, crew grid, mission chapters, timeline, quick actions, gallery, FAQ, footer
  - `src/styles/pages.css`: events directory & dialog, decorative vault & stepper, digital pass, participant & admin dashboards
  - `src/styles/responsive.css`: `900px`, `600px`, and `prefers-reduced-motion: reduce` overrides

---

## 2. Dependency Verification

- **Runtime & Toolchain Verified:**
  - Node.js: `v24.19.0` (`.mise.toml` specifies `22`; compatible)
  - pnpm: `10.34.3` (matches `.mise.toml` `10.34.3`)
- **Production Dependencies (`package.json`):**
  - `react`: `^19.0.0`
  - `react-dom`: `^19.0.0`
  - `gsap`: `^3.15.1` (installed for ScrollTrigger, timelines, and `quickTo` parallax)
- **Uninstalled by Policy (Phase 2 restrictions):**
  - Three.js, React Three Fiber, React Router, MongoDB, and payment SDKs were intentionally **not** installed.

---

## 3. Build & Format Results

- `pnpm exec oxfmt --check src` → **Passed** (`exit 0`)
- `pnpm exec tsc --noEmit` → **Passed** (`exit 0`, zero TypeScript errors)
- `pnpm run build` (`vite build`) → **Passed** (`exit 0`, 45 modules transformed, production bundle written to `dist/`)

---

## 4. Running Development Server

- **Local URL:** `http://localhost:8443/` (Vite `v8.1.7` running on port `8443` per `vite.config.ts`)

---

## 5. Reference Website Comparison

Inspected captured desktop (`1440×900`) and mobile (`390×844`) renders of `https://ignitrron-26-home.freelancerskpriet.workers.dev/` stored in `artifacts/phase-2-screenshots/reference/` alongside HEIST Version 4:

| Dimension | Reference (`IGNITRRON '26`) | HEIST Phase 2 |
|---|---|---|
| Navigation | Dense 10-item bar with icons + Login | Focused 5-link bar (`11px` legible uppercase) + `Participant` & `Register` CTAs, responsive drawer under `900px` |
| Hero Composition | High-contrast full-bleed character ensemble framing oversized title & 2 CTAs | Preserved crime-thriller crimson `#e50914` / `#080808` palette with brighter campus plate, framed 5-slot ensemble, and clean mobile CTA clearance |
| Event Discovery | Category grid | Search + `All` / `Technical` / `Non-technical` filters + Escape-closable accessible dialog + 5 scroll-driven mission chapters |
| Registration | Standard pass/registration links | 5-step decorative metallic vault (`pointer-events: none` when open), step heading focus management, summary, and simulated payment states |
| Brand Identity | Sci-fi / superhero event styling | Preserved KPRIET HEIST editorial crime-thriller identity (no proprietary code or branding copied) |

---

## 6. Visual Audit & Targeted Refinements

Addressing the Version 4 visual findings within the frozen design system:
1. **Excessively dark hero composition:** Raised `.hero-bg` brightness (`0.35 → 0.56`) and balanced `.hero-glow` / `.hero-depth-*` overlays so KPRIET campus architecture and crimson lighting remain visible behind `HEIST`.
2. **Hero framing around `HEIST`:** Adjusted `.hero-crew` inset (`10% 4% 0`) and `.hero-title` vertical rhythm so the 5 crew slots frame the display wordmark naturally.
3. **Barely visible character placeholders:** Strengthened `.hero-character .character-placeholder` borders/gradients, raised `.asset-label` opacity (`0.35 → 0.82`) and spacing (`bottom: 54px` on desktop, `36px` on mobile) to prevent overlap with `.hero-production-note`, and suppressed duplicate `.hero-character-name` while placeholders are active.
4. **Small navigation typography:** Increased `.nav-links button` from `9px` to `11px` (with active crimson underline) and `.brand > span` from `7px` to `9px`.
5. **Planning room SVG threads & mission state sync:** Added missing `.evidence-network`, `.evidence-thread-path`, `.character-media`, and `.mission-sequence > div.is-active-state` styles, and removed the conflicting CSS `animation-timeline: view()` block in favor of GSAP `ScrollTrigger`.

---

## 7. Before-and-After Screenshots

All captures are stored under `artifacts/phase-2-screenshots/`:
- **Baseline (`before/`):** 21 captures (`homepage-1920x1080.png`, `homepage-1440x900.png`, `homepage-1366x768.png`, `homepage-768x1024.png`, `homepage-390x844.png`, `homepage-360x800.png`, `intro-1440x900.png`, `planning-1440x900.png`, `events-1440x900.png`, `vault-closed-1440x900.png`, `vault-open-1440x900.png`, `pass-1440x900.png`, `participant-1440x900.png`, `admin-1440x900.png`, plus `screen-*.png`).
- **Reference (`reference/`):** 8 captures (`ref-desktop-1440x900-*.png`, `ref-mobile-390x844-*.png`, `reference-desktop-1440x900-*.png`, `reference-mobile-390x844-*.png`).
- **Post-Phase 2 (`after/`):** 14 captures across all 6 viewports (`homepage-1920x1080.png`, `homepage-1440x900.png`, `homepage-1366x768.png`, `homepage-768x1024.png`, `homepage-390x844.png`, `homepage-360x800.png`) and all flows (`intro-1440x900.png`, `planning-1440x900.png`, `events-1440x900.png`, `vault-closed-1440x900.png`, `vault-open-1440x900.png`, `pass-1440x900.png`, `participant-1440x900.png`, `admin-1440x900.png`).

---

## 8. Animation Architecture

- **GSAP + ScrollTrigger** (`src/animations/gsapConfig.ts`, `src/animations/timelines.ts`) manages:
  - Hero reveal timeline + desktop pointer parallax via `gsap.quickTo` (`min-width: 901px`)
  - Intro camera scale and label markers (`campus`, `professorIn`, `crewIn`, `arrival`, `planningBridge`)
  - Planning room board push-in and sequential SVG `strokeDashoffset` line drawing across all 5 evidence paths
  - Mission chapter ScrollTriggers (copy/character entry, scrubbed environment & blueprint parallax, and `START` / `ACTION` / `RESOLVE` active-state tracking; mobile uses lightweight copy reveal)
  - Vault entrance animation, `FormStep` key-remounted step transitions with heading focus management, and digital pass reveal
  - Global `(prefers-reduced-motion: reduce)` guards skipping GSAP motion, hiding hero embers/pass sheen, and rendering final states immediately (e.g., Planning Room at `100% SECURED` / `WELCOME TO HEIST`).

---

## 9. Character Asset Availability

- Manifest checked at `public/assets/characters/asset-manifest.json`:
  - **`status`:** `"authorized-source-assets-pending"`
  - **Mandatory characters:** `professor`, `tokyo`, `berlin`, `rio`, `nairobi`
- `CharacterSlot` + `characterAssets.ts` support AVIF/WebP/PNG (`portraits`, `full-body`, `cutouts`, `expressions`), WebM alpha video (`motion/walk`, `motion/idle`, `motion/academic`), and optional `.glb` models (`models`).
- No authorized original character portraits, cutouts, or genuine motion plates are present in `public/assets/characters/`, so all scenes honestly preserve labeled `CharacterPlaceholder` slots without substituting generic/AI likenesses or claiming genuine walk animation.

---

## 10. Playwright Browser Test Results

Verified against live `http://localhost:8443/` using Chromium (`chromium-1255`) with **0 console errors** and **0 page errors**:

| Viewport | `scrollWidth / innerWidth` | Horizontal Overflow | Nav Font Size | Hero / Crew / Chapters | Mobile Menu |
|---|---|---|---|---|---|
| `1920×1080` | `1920 / 1920` | `false` | `11px` | `5 / 5 / 5` | N/A |
| `1440×900` | `1440 / 1440` | `false` | `11px` | `5 / 5 / 5` | N/A |
| `1366×768` | `1366 / 1366` | `false` | `11px` | `5 / 5 / 5` | N/A |
| `768×1024` | `768 / 768` | `false` | `11px` | `5 / 5 / 5` | `true` (`aria-expanded`) |
| `390×844` | `390 / 390` | `false` | `11px` | `5 / 5 / 5` | `true` (`aria-expanded`) |
| `360×800` | `360 / 800` | `false` | `11px` | `5 / 5 / 5` | `true` (`aria-expanded`) |

- **Intro sequence:** Pause/Play toggle, Mute/Unmute toggle, and `Skip intro` verified.
- **Planning room:** 5 evidence cards + 5 SVG `.evidence-thread-path` elements (`rgb(229, 9, 20)` stroke) rendered over `1090×632` board; `Enter headquarters` verified.
- **Mission chapters:** ScrollTrigger updated `.mission-sequence > div.is-active-state` across 3 states.
- **Events directory:** `All` (`7`), `Technical` (`5`), `Non-technical` (`2`), search (`"Campus"` → `1`), dialog `role="dialog"` open, `Escape` close, and `Select this event` → registration verified.
- **Vault & registration:** Unlock opened `.vault.open` (`pointer-events: none` on `.vault-door`), moved focus to `IDENTIFY THE RECRUIT.`, retained participant name & selected events in summary, toggled `Pending` / `Failed` / `Verified` states, and revealed `.pass-card` (`HEIST-DEMO-001`).
- **Dashboards:** Participant (`Schedule`) and Admin (`QR Check-in`) menu switching + `Exit dashboard` verified.
- **Reduced motion (`prefers-reduced-motion: reduce`):** Planning room rendered `WELCOME TO HEIST` / `100% SECURED` immediately; `.hero-atmosphere` hidden (`display: none`); `.hero-title` opacity `1`.

---

## 11. Remaining Blockers

1. **Authorized original character assets:** High-res transparent cutouts, portraits, and genuine synchronized walk/idle/academic alpha motion plates for Professor, Tokyo, Berlin, Rio, and Nairobi (`public/assets/characters/`).
2. **Approved KPRIET campus & 5 event environment plates:** Required in `public/assets/environments/` to replace placeholder campus imagery.
3. **Official symposium details:** Confirmed dates, fees, rules, team sizes, venues, accommodation details, and organizer contacts.
4. **Backend & payment architecture (Phase 3+):** Express/API server, database persistence, authentication/RBAC, server-side fee calculation, webhook-verified payments, signed QR pass issuance, and admin CRUD/reporting per `docs/backend-api-requirements.md`.

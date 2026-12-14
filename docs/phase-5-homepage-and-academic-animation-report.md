# HEIST — Phase 5 Cinematic Homepage and Academic Event Experiences Report

## 1. Implementation Details

Phase 5 builds on Phase 4 (`3ee399c`, `checkpoint-phase-4-cinematic-experience`) to deliver scroll-coordinated homepage storytelling, tailored academic chapter environments, reusable event detail dialogs, direct event-to-registration pre-selection, viewport-aware video pausing, and dedicated mobile chapter stacking.

### Key Files Created or Updated
- **Shared Event Data & Types:**
  - `src/types/heist.ts`: Extended `EventItem` with `description`, `eligibility`, `teamSize`, `rules`, `fee`, `schedule`, and `venue`.
  - `src/data/heist.ts`: Populated all 7 events (`Paper Presentation`, `Coding Competition`, `Technical Quiz`, `Hackathon`, `Project Expo`, `Campus Trail`, `Frame the Heist`) with academic descriptions while preserving `TBA` / `TO BE ANNOUNCED` / `SCHEDULE TBA` values for unconfirmed official details.
  - `src/services/eventService.ts`: Added `getEventByName()` to share a single source of truth across chapters, directory, and registration.
- **Reusable Event Modal & Registration Flow Continuity:**
  - `src/components/ui/EventDetailModal.tsx`: Accessible shared modal (`role="dialog"`, `aria-modal="true"`, `Escape` and backdrop close) displaying Rules, Team size, Eligibility, Fees, Schedule, Venue, and `Select this event`.
  - `src/hooks/useQueryRoute.ts`, `src/App.tsx`, `src/pages/EventsPage.tsx`, `src/pages/RegisterVaultPage.tsx`, `src/pages/PassPage.tsx`: Clicking `Register` on any academic chapter or `Select this event` in `EventDetailModal` carries the selected event into `RegisterVaultPage` (pre-checked in Step 2, queued on Vault welcome, retained in Summary, and forwarded to `PassPage` upon simulated payment verification; `?screen=pass` direct access retains its clean default preview state).
- **Five Academic Chapter Stages & Character Viewport Optimization:**
  - `src/scenes/MissionChaptersSection.tsx`: Configured domain-specific academic stage props (`SEMINAR STAGE // PROJECTOR SCREEN` for Professor, `COMPUTER LAB // WORKSTATION` for Tokyo, `QUIZ STAGE // SCOREBOARD` for Berlin, `SYSTEMS LAB // ARCHITECTURE` for Rio, `EXPO FLOOR // PROTOTYPE BOOTH` for Nairobi), 8-field configurable metadata grid, interactive `01 START` / `02 ACTION` / `03 RESOLVE` state selector, `View details` modal trigger, and `Register` action.
  - `src/components/ui/CharacterSlot.tsx`: Added `IntersectionObserver` on character motion `<video>` elements to pause playback automatically when scrolled outside the viewport (`threshold: 0.15`), plus pose-state labeling (`START` / `ACTION` / `RESOLVE`) on pending placeholders.
- **Hero Scroll Camera & Mobile Layout:**
  - `src/animations/timelines.ts`: Added desktop scrubbed `ScrollTrigger` camera depth across `.hero-bg` and `.hero-crew` into the overview strip, and per-chapter camera profiles (seminar dolly, workstation push, quiz reframe, lateral systems truck, exhibition arc).
  - `src/styles/home.css` & `src/styles/responsive.css`: Added `.mission-stage-prop`, `.mission-meta-grid`, state-based spotlight accents, `.asset-spec` clearance below `.mission-sequence`, and clean vertical stacking for mobile chapters (`<= 600px`) with zero overlap.

---

## 2. Animation Specifications

| Scene / Feature | Trigger | Behavior | Reduced Motion |
|---|---|---|---|
| **Hero Ensemble & Camera** | Mount + Scroll (`min-width: 901px`) | Staggered 5-slot reveal + `quickTo` pointer parallax + scrubbed `ScrollTrigger` depth push (`1.04 → 1.10`) into overview | Static final state, embers hidden |
| **Professor — Paper Presentation** | Scroll (`top bottom → bottom top`) & `START/ACTION/RESOLVE` | 3% seminar dolly-in (`1.06 → 1.095`); stage highlights seminar projector/thesis props | Resolved frame (`resolve`) |
| **Tokyo — Coding Competition** | Same | 4% workstation push (`1.06 → 1.105`); stage highlights coding lab constraints & test suite | Resolved frame (`resolve`) |
| **Berlin — Technical Quiz** | Same | Quiz hall push + `0.8% → -0.8%` scoreboard reframe; stage highlights subject categories & buzzer | Resolved frame (`resolve`) |
| **Rio — Hackathon** | Same | Lateral truck (`1.2% → -1.2%`) + push; stage highlights `CLIENT → API` architecture & build | Resolved frame (`resolve`) |
| **Nairobi — Project Expo** | Same | Exhibition arc (`-1.0% → 1.0%`) + push; stage highlights demo bench & visitor review | Resolved frame (`resolve`) |

---

## 3. Character & Academic Motion Asset Availability

- **Character Asset Manifest (`public/assets/characters/asset-manifest.json`):** `status: "authorized-source-assets-pending"` (`0/5` approved portraits, cutouts, or `motion/walk`, `motion/idle`, `motion/academic` clips).
- **Environment Asset Manifest (`public/assets/environments/environment-manifest.json`):** `status: "approved-kpriet-photography-pending"` (`isActualKprietPhoto: false`).
- All five chapters use labeled `CharacterPlaceholder` slots and atmospheric placeholder environments without substituting generic/AI faces or misrepresenting CSS parallax as genuine character activity motion.

---

## 4. Screenshots & Recording (`artifacts/phase-5-screenshots/`)

- **Scroll Demonstration Recording:** `artifacts/phase-5-screenshots/homepage-scroll-demo.webm` (`1,723,926` bytes)
- **Responsive Homepages:** `homepage-desktop-1920x1080.png`, `homepage-desktop-1440x900.png`, `homepage-desktop-1366x768.png`, `homepage-tablet-768x1024.png`, `homepage-mobile-390x844.png`, `homepage-mobile-360x800.png`
- **All 5 Academic Chapters × 3 States (`1440×900`):** `chapter-{professor|tokyo|berlin|rio|nairobi}-{start|action|resolve}.png` (`15` screenshots)
- **Modal & Mobile Chapters:** `chapter-event-details-modal.png`, `mobile-chapter-professor.png`, `mobile-chapter-tokyo.png`

---

## 5. Performance Measurements

- **Test Environment:** Windows 11, Chromium (`chromium-1255`), headless `1440×900`, Vite `v8.1.7` dev server at `http://localhost:8443/`.
- **Measured Dev-Server Metrics:**
  - `DOMContentLoaded`: `197 ms`
  - `loadEventEnd`: `1053 ms`
  - Resources loaded: `49` (`7,097 KB` transferred in unminified dev mode; placeholder environment `cinematic-campus.png` is `2,321.26 kB`)
  - Homepage scroll frame pacing (`requestAnimationFrame` sample): `132 FPS`
- **Production Bundle (`pnpm run build`):** `50` modules in `417 ms` (`dist/assets/index-EQqHWX9K.css` `54.34 kB` / `12.86 kB` gzip; `dist/assets/index-BDsVI768.js` `372.89 kB` / `123.94 kB` gzip). *Note: Final production media LCP/transfer metrics will require re-measurement once real 4K/WebM character and campus assets replace placeholders.*

---

## 6. Browser & Regression Test Results

- **Format, TypeScript & Build (after final edit):** `pnpm exec oxfmt --check src` (`exit 0`, 38 files), `pnpm exec tsc --noEmit` (`exit 0`), `pnpm run build` (`exit 0`).
- **Console / Runtime Errors:** `0` console errors, `0` page errors.
- **All 6 Viewports (`1920×1080`, `1440×900`, `1366×768`, `768×1024`, `390×844`, `360×800`):** `horizontalOverflow: false`, `brokenImages: 0`.
- **All 5 Chapters & States:** Every chapter (`professor`, `tokyo`, `berlin`, `rio`, `nairobi`) rendered `8` metadata items and switched cleanly across `START`, `ACTION`, and `RESOLVE` (`aria-pressed="true"`).
- **Event-to-Registration Flow:** Chapter `View details` modal (`Paper Presentation`) → `Select this event` → Vault preselected `Paper Presentation` → Summary retained → Payment `Verified` → Pass displayed `Meera Nair` + `Paper Presentation`. Direct chapter `Register` on Tokyo preselected `Coding Competition`.
- **Preserved Flows:** Events filters (`7` all, `5` technical, `2` non-technical), Intro replay + sound toggle + skip, Planning room, Participant & Admin dashboards, and Reduced Motion (`atmosphereDisplay: "none"`, `professorPose: "resolve"`) all passed.

---

## 7. Remaining Blockers

1. Authorized original character portraits, cutouts, and genuine academic activity/walk/idle media (`public/assets/characters/`).
2. Approved KPRIET campus and five venue environment plates (`public/assets/environments/`).
3. Official symposium dates, fees, eligibility, team sizes, rules, schedules, venues, and contacts.
4. Backend APIs, authentication, database persistence, and webhook-verified payments (next phase).

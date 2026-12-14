# HEIST — Phase 6 Cinematic Vault, Registration & Digital Pass Report

## 1. Implementation Details

Phase 6 completes the frontend architecture for the decorative vault, multi-step registration form, event selection, integer-paise fee calculator, KPR Charities payment simulation interface, demo digital entry pass, participant dashboard, admin frontend readiness, and typed FastAPI + MongoDB API contracts (`403a749` → Phase 6).

### Key Files Created or Updated
- **Typed Backend Contracts (`src/types/api.ts`, `src/services/apiClient.ts`):**
  - Defined strict request/response interfaces (`ApiErrorResponse`, `FeeQuoteRequest/Response`, `RegistrationCreateRequest/Response`, `PaymentInitiateRequest/Response`, `PaymentStatusResponse`, `DigitalPassResponse`, `ParticipantDashboardResponse`, `AdminDashboardResponse`, `HeistApiClient`).
  - Implemented `mockHeistApi` with in-memory `idempotencyKey` duplicate-submission protection and documented `/api/v1/*` endpoint mappings without implementing backend services or MongoDB connections.
- **Integer-Paise Fee Calculator (`src/services/feeCalculator.ts`, `src/data/heist.ts`, `src/types/heist.ts`):**
  - Computes all line items, discounts, and totals in integer minor currency units (`paise`) via `calculateFeeQuote` and `formatMinorInr`.
  - Unknown/TBA official fees (`feePaise === null`) never coerce to `0` and set `checkoutAllowed: false`.
  - Includes an explicit opt-in `"Preview synthetic test fees"` toggle (`useSyntheticPreviewPricing`) for QA/testing (`SYNTH10`, `KPRIET20`, 3+ event bundle discount, `Campus Trail` FREE ₹0).
- **Cinematic Decorative Vault & Multi-Step Form (`src/pages/RegisterVaultPage.tsx`, `src/animations/timelines.ts`, `src/hooks/useQueryRoute.ts`, `src/styles/pages.css`, `src/styles/responsive.css`):**
  - Added metallic bolts, crimson LED indicator, GSAP handle rotation (`animateVaultDoorUnlock`), and an immediate `"Skip animation"` action on Step 0.
  - Preserved `.vault.open .vault-door` `pointer-events: none` and `aria-hidden="true"` when open.
  - Implemented configurable fields (`registrationFieldSpecs`: Full name, Email, 10-digit Mobile, College, Department, Year of study, plus conditional Team name & Team size — zero Aadhaar/sensitive IDs).
  - Preserved form draft state across Previous/Next steps and route switches; enforced accessible inline `role="alert"` validation and `idempotencyKey` duplicate-submission locking.
- **KPR Charities Payment Interface & Digital Pass (`src/pages/RegisterVaultPage.tsx`, `src/pages/PassPage.tsx`):**
  - Separated **Permanent KPR Charities Static QR** (explicitly noting no automatic amount prefill or auto-verification) from **Future Dynamic UPI Intent (Pending FastAPI)**.
  - Typing a UTR/reference never self-verifies payment; includes `Refresh status`, `Retry payment`, and clearly labeled `Pending` / `Failed` / `Verified (Sim)` controls.
  - Upgraded `PassPage.tsx` with `DEMO — NOT VALID FOR ENTRY` banner, participant/college/event/date/payment metadata, opaque PII-free `qrToken`, `.txt` download, print-friendly `@media print` CSS, and responsive mobile layout.
- **Participant & Admin Dashboards (`src/pages/DashboardPage.tsx`):**
  - Expanded Participant Dashboard across all 9 areas (`Registration summary`, `Registered events`, `Payment status`, `Digital entry pass`, `Schedule`, `Venue information`, `Profile`, `Announcements`, `Help & contact`) clearly labeled `NO AUTH ACTIVE`.
  - Preserved Admin Dashboard read-only UI states (`Overview`, `Events`, `Participants`, `Registrations`, `Payments`, `Pending verification`, `Schedule`, `QR Check-in`, `Reports`, `Settings`).

---

## 2. Registration Validation Rules

| Field | Rule | Error Feedback |
|---|---|---|
| `Full name` | Required, trimmed length `>= 2` | Inline `role="alert"` + `aria-invalid="true"` |
| `Email address` | Required, `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` | Inline `role="alert"` |
| `Mobile number` | Required, configurable pattern `/^(\+?91[-\s]?)?[6-9]\d{9}$/` | `"Enter a valid 10-digit mobile number."` |
| `College name` | Required, trimmed length `>= 2` | Inline `role="alert"` |
| `Department` | Required, trimmed length `>= 2` | Inline `role="alert"` |
| `Year of study` | Required select (`I Year` – `PG / Other`) | Inline `role="alert"` |
| `Selected events` | Minimum `1` event selected before Step 3 | `"Select at least one symposium event to continue."` |
| `Submission` | `idempotencyKey` + `isSubmitting` lock | Prevents duplicate reference creation on rapid clicks |

---

## 3. Fee Calculation & Payment Simulation Limitations

- **Official Mode (Default):** All 7 events carry `feePaise: null` (`"TBA"`). `calculateFeeQuote` sets `hasUnknownFees: true`, `formattedTotal: "TBA"`, and `checkoutAllowed: false` — never treating unknown fees as `₹0`.
- **Synthetic Test Mode:** Toggling `"Preview synthetic test fees"` uses `syntheticPreviewPaise` (`₹150` Paper Presentation + `₹100` Coding Competition + `₹250` Hackathon = `₹500` → `₹450` with 10% multi-event discount; removing Coding Competition recalculates to `₹400`).
- **KPR Charities Payment Limitation:** Static permanent QR codes do not support server-enforced amount binding or automatic callbacks; simulated states (`Pending`, `Failed`, `Verified (Sim)`) are for frontend verification only and cannot verify real financial transactions.

---

## 4. Digital Pass & Backend Contracts

- **Demo Pass Banner:** `"DEMO — NOT VALID FOR ENTRY"`.
- **QR Token Policy:** `qrToken` uses an opaque token format (`HEIST-TOKEN:HEIST-DEMO-001:DEMO-SIG-ONLY`) containing zero participant PII.
- **API Contracts (`src/types/api.ts`):** Ready for FastAPI endpoints (`/api/v1/events`, `/api/v1/registrations/quote`, `/api/v1/registrations`, `/api/v1/payments/initiate`, `/api/v1/payments/:ref/status`, `/api/v1/passes/:id`, `/api/v1/dashboard/participant`, `/api/v1/dashboard/admin`).

---

## 5. Screenshots & Recording (`artifacts/phase-6-screenshots/`)

- **Browser Video Recording:** `artifacts/phase-6-screenshots/registration-experience.webm` (`2,995,206` bytes)
- **Screenshots (13 captures):** `vault-closed-1440x900.png`, `vault-open-1440x900.png`, `participant-details-1440x900.png`, `event-selection-1440x900.png`, `registration-summary-1440x900.png`, `payment-pending-1440x900.png`, `payment-failed-1440x900.png`, `payment-verified-sim-1440x900.png`, `digital-pass-1440x900.png`, `participant-dashboard-1440x900.png`, `admin-dashboard-1440x900.png`, `mobile-registration-390x844.png`, `mobile-pass-390x844.png`.

---

## 6. Browser & Build Verification Results

- **Format, TypeScript & Build (after final edit):** `pnpm exec oxfmt --check src` (`exit 0`, 41 files), `pnpm exec tsc --noEmit` (`exit 0`), `pnpm run build` (`exit 0`, 52 modules built in `406ms`; CSS `59.06 kB` / `13.79 kB` gzip; JS `395.10 kB` / `130.84 kB` gzip).
- **Playwright Verification (`http://localhost:8443/`):**
  - `0` console errors, `0` page errors.
  - **All 6 Viewports (`1920×1080`, `1440×900`, `1366×768`, `768×1024`, `390×844`, `360×800`):** `regOverflow: false`, `passOverflow: false`.
  - **Vault & Skip:** `pointerEvents: "none"`, `ariaHidden: "true"`, `isOpen: true`; `Skip animation` confirmed instant (`skippedInstant: true`, `step1Visible: true`).
  - **Validation & Preservation:** `6` required field alerts on empty submit, invalid phone caught, `Previous` preserved `"Karthik Rajan"`, empty selection caught, Summary retained name & team.
  - **Fee Quotes:** Official `"TBA"`, synthetic 3-event `"₹450"`, after chip removal `"₹400"`.
  - **Payment & Pass:** UTR entry kept `"AWAITING PAYMENT"`, Dynamic UPI preview switched cleanly, `Failed` → `Retry payment` restored `"AWAITING PAYMENT"`, Pass rendered `"DEMO — NOT VALID FOR ENTRY"`, `"Karthik Rajan"`, `"Paper Presentation, Hackathon"`, and PII-free QR token.
  - **Dashboards, Regression & Reduced Motion:** Participant (`Announcements` + `Open full pass`), Admin (`Pending verification`), chapter-to-registration preselection (`Coding Competition`), Events (`7`), Intro, Planning room, and `prefers-reduced-motion` (`passOpacity: "1"`) all passed.

---

## 7. Remaining Blockers

1. FastAPI + MongoDB backend implementation, authentication/RBAC, server-side fee calculation, webhook payment verification, and signed QR pass issuance.
2. Official KPRIET fee schedule, event dates, eligibility rules, team limits, venues, and permanent KPR Charities QR image asset.
3. Authorized original character assets (`public/assets/characters/`) and approved KPRIET campus/venue plates (`public/assets/environments/`).

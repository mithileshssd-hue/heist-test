# HEIST Make Version 2 — Verification and Developer Handoff

## Verification performed

- Production build: `pnpm run build` — passed.
- Render method: production `dist` opened in headless Chromium from a temporary file-safe copy because the supervised Make preview server was unavailable and `$PORT` was unset.
- Responsive visual captures:
  - 1920 × 1080 — passed visual capture.
  - 1440 × 900 — passed visual capture.
  - 1366 × 768 — passed visual capture.
  - 768 × 1024 — passed visual capture.
  - 390 × 844 — passed visual capture.
  - 360 × 800 — passed visual capture.
- Mobile captures show the compact navigation trigger, stacked actions and contained character asset slots.
- Registration remains reachable from the fixed navigation without viewing the optional intro.
- Keyboard focus styles are present for buttons, inputs and disclosure controls.
- Reduced-motion mode removes looping and transition motion.
- Horizontal overflow is suppressed globally; the required target captures show no visible component overlap.

## Captured states

All images are actual Chromium renders of the Version 2 production build and are stored in `artifacts/heist-v2-screenshots/`.

- `entrance-1440.png`
- `planning-room-1440.png`
- `homepage-1920.png`
- `homepage-1440.png`
- `homepage-1366.png`
- `homepage-tablet-768.png`
- `homepage-mobile-390.png`
- `homepage-mobile-360.png`
- `mission-professor.png`
- `mission-tokyo.png`
- `mission-berlin.png`
- `mission-rio.png`
- `mission-nairobi.png`
- `event-explorer.png`
- `vault-closed.png`
- `registration-form.png`
- `payment-interface.png`
- `digital-pass.png`
- `participant-dashboard.png`
- `admin-dashboard.png`

## Review-state URLs

These query parameters are intentionally available for deterministic design review and screenshot automation:

- `?screen=intro`
- `?screen=planning`
- `?screen=home`
- `?screen=mission-professor`
- `?screen=mission-tokyo`
- `?screen=mission-berlin`
- `?screen=mission-rio`
- `?screen=mission-nairobi`
- `?screen=events`
- `?screen=register&step=0` through `step=4`
- `?screen=pass`
- `?screen=participant`
- `?screen=admin`

## Developer handoff requirements

1. Obtain and approve the assets listed in `character-asset-manifest.md` before replacing any labeled slot.
2. Replace the atmospheric campus placeholder with approved KPRIET wide, medium and foreground plates.
3. Export character assets from one approved master set and preserve focal point, ground line and light direction.
4. Use responsive `<picture>` sources and AVIF/WebP derivatives; preload only the critical hero plate.
5. Implement production scroll choreography with GSAP ScrollTrigger only after final assets and copy are locked.
6. Keep the existing CSS reduced-motion path and provide static final-state images for every motion sequence.
7. Do not connect payment controls until backend, security, privacy and college approval requirements are defined.
8. Replace all TBA values only from the official college event data source.

## Unresolved limitations

- Authorized original character imagery and usage permissions are not supplied.
- Genuine synchronized character walking and event-action animations are not supplied; no claim is made that they are complete.
- Actual KPRIET photography and photoreal academic event environments are not supplied.
- The planning room uses layered CSS texture and the vault uses CSS perspective; final photoreal output requires approved photography or 3D/PBR assets.
- The reference site could be source-inspected, but the Make browser was disconnected, so its rendered animation timing and mobile runtime behavior could not be directly inspected.
- Preview-server interaction testing was unavailable in this session; captures were produced from the successful production build instead.

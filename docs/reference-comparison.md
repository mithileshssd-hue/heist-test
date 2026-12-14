# HEIST Make Version 4 — Frozen Reference Comparison

Reference reviewed: IGNITRRON '26 public homepage source on the Version 2 implementation date.

## What could be inspected

- Information architecture, document structure, navigation labels, loading experience and declared interaction layers.
- Persistent navigation with overflow/more handling.
- Hero, countdown, about, metrics, timeline, quick actions, categories, registration, accommodation, FAQ and contact hierarchy.
- Declared canvas effects including sparks, lightning, HUD and scroll progress.
- Responsive intent visible in markup and linked experience structure.

## What could not be inspected

On the Version 3 implementation date, browser navigation to the public URL succeeded, but the Make browser classified the page as an external target and blocked DOM inspection and screenshot capture. Therefore rendered typography, actual animation timing, canvas performance, hover quality, runtime mobile breakpoints and visual output still could not be directly observed or screenshot-tested. The comparison is based on the previously fetched public document structure, not a claim of pixel-level visual inspection.

## Comparison and Version 2 response

| Area | Reference pattern | HEIST Version 3 response |
|---|---|---|
| Navigation | Dense persistent navigation, overflow menu, login path | Focused persistent navigation, mobile menu, participant/admin routes and immediate registration |
| Loading | HUD initialization sequence | Optional five-scene cinematic entrance plus planning-board loader; always skippable |
| Information hierarchy | Broad festival section coverage | Same broad coverage, with a stronger editorial/cinematic hierarchy and fewer dashboard motifs |
| Event discovery | Categories and action matrix | Search, technical/non-technical filters, detailed mission modal and character-led chapters |
| Motion | Declared sparks, lightning, HUD canvases and reveals | Low-density atmosphere, camera pushes, board sequencing, mission chapters and reduced-motion support |
| Registration | Pass and process sections | Connected decorative vault, student details, multi-event selection, summary and simulated payment states |
| Responsive UX | Mobile navigation declared | Mobile menu, stacked chapters, touch-size controls, transactional vault simplification and overflow containment |
| Identity | Sci-fi HUD / reactor | Cinematic crime-thriller editorial language, crimson practical lighting, evidence board and metallic vault |

## Remaining blockers

- Original character portraits, transparent full-body images and genuine motion plates are missing and permission is unverified.
- Actual KPRIET campus photographs were not supplied; the current campus plate is an atmospheric placeholder.
- Photoreal event environments and academic action photography are not supplied.
- The CSS vault communicates depth but requires a quality 3D model and PBR textures for fully photoreal interactive metal.
- Final dates, event assignments, fees, venue, contact information and schedule require college confirmation.

## Frozen Make verification status

- Homepage composition: reference runtime inaccessible; no visual-quality claim made.
- Navigation and information hierarchy: previous source-level comparison retained.
- Animation quality: runtime inaccessible; no timing/performance claim made.
- Event discovery and registration: source-level patterns compared; HEIST flows remain functional prototype UI.
- Mobile responsiveness: reference runtime inaccessible; HEIST is covered by its own 768, 390 and 360px capture targets.

## Antigravity runtime review task

Do not repeat the blocked Make-browser inspection. During production review, Antigravity should use a normal browser to compare the reference and HEIST side by side at 1440×900, 768×1024 and 390×844. Record navigation density, hero hierarchy, animation frame pacing, event-discovery steps, registration steps, layout shifts, keyboard operation and reduced-motion behavior. Treat this as a qualitative benchmark, not a request to copy the reference's identity.

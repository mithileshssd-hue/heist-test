# HEIST Make Version 4 — Frozen Animation Specification

| Animation | Trigger | Start → end | Duration / easing | Desktop | Mobile | Reduced motion | Required assets | Production recommendation |
|---|---|---|---|---|---|---|---|---|
| Campus camera reveal | Intro load | Wide dark campus, 106% scale → tighter 113% push-in | 1.7s per shot, `cubic-bezier(.22,.7,.2,1)` | Multi-plane parallax and atmospheric drift | Cropped push-in, no lateral travel | Static final frame | Approved campus wide/medium/foreground plates | Current CSS is implemented; GSAP timeline for final shot sync |
| Character title reveal | Intro scene change | 24px lower, 0 opacity → registered position, full opacity | 0.8–1s, ease-out | Staggered depth composition | Reduced stagger, larger crop | Immediate final state | Approved transparent full-body plates | Current CSS shell implemented; GSAP recommended for exact timing |
| Group campus approach | Intro phase 3 | Distant synchronized walk → arrival mark | 5–7s, natural filmed cadence | Full 4K alpha/video composite with contact shadows | Shorter 3–4s alternate crop | Final arrival still | Authorized group walk plate or five matched skeletal assets | **Blocked**; requires filmed alpha video, skeletal animation, or equivalent motion asset |
| Planning-board camera | Planning entry | Desk foreground at 102% → evidence-board focus at 108% | 4.3s, slow ease-in-out | Subtle zoom and lamp falloff | Static crop with loading sequence | No zoom | Wall, desk, paper, portrait and blueprint textures | Current CSS atmosphere; GSAP for production camera choreography |
| Red connection draw | Planning load | 0% line scale → complete evidence network | 0.65s each, staggered | Sequential line drawing and pin pulse | Fewer simultaneous lines | Full network visible | SVG path plan | CSS prototype; GSAP DrawSVG or native SVG stroke-dashoffset |
| Homepage character parallax | Pointer/scroll | Layer offsets ±12px → opposite offsets | Continuous, damped 0.8s | Five depth planes | Disabled; static approved crop | Disabled | Transparent character plates and background plate | GSAP quickTo or Framer Motion; no Three.js required |
| Atmospheric embers | Hero visible | Low opacity drift from bottom → upper frame | 6–12s linear loops | Four low-density particles | Two particles | Hidden | None | Current CSS implemented |
| Mission chapter reveal | Chapter enters viewport | Copy + character at 24px/3% offset → locked composition | 0.9s, ease-out | Sticky-feeling cinematic chapter | Standard stacked reveal | Immediate final state | Event environment and character pose plates | Current CSS view-timeline where supported; IntersectionObserver + GSAP for production |
| Mission action sequence | Chapter progress | Start pose → action pose → resolve pose | 2.4–4s, event dependent | Scroll-scrubbed 3-state crossfade | Tap/auto sequence, not scrubbed | Resolve frame only | Three approved pose/animation states per character | **Blocked**; use GSAP ScrollTrigger with still plates or authored video; skeletal motion only if supplied |
| Vault camera approach | Registration entry | Vault at 94%, low light → 100%, rim lights active | 0.8s, ease-out | Perspective approach | Simple opacity/rim reveal | Static open/closed state | Metal normal/roughness maps optional | CSS implemented; Three.js optional only for true 3D |
| Vault door open | Unlock action | 0° → -110° Y rotation with interior reveal | 1.2s, `cubic-bezier(.7,0,.2,1)` | Perspective door swing, contact shadow | Door omitted to prioritize form speed | Instant form reveal | High-resolution vault door plate or 3D model | Current CSS implemented; Three.js required for photoreal interactive metal |
| Pass sheen | Verified payment / pass load | Highlight off-card → across foil surface | 4s loop | Subtle foil pass | Same, lower contrast | Hidden | Optional foil displacement map | Current CSS implemented |

## Motion principles

- No flashing, high-frequency camera shake or animation that blocks registration.
- Skip Intro remains available immediately and reduced-motion users receive final states.
- Cinematic delays are limited to the optional entrance; all transactional screens are immediate.
- Use GSAP only for production timeline synchronization and scroll choreography. Three.js is optional for the vault, not required for the information architecture.

## Final entrance composition and timeline

The implemented entrance is a **CSS previs only**. It now contains explicit background, middle-ground, character, ground/contact and foreground layers. It is not a completed realistic walking animation.

| Time | Camera / action | Production asset |
|---|---|---|
| 0.0–1.7s | 4K KPRIET wide plate pushes from 106% to 110%; mist drifts independently | Approved wide, mid and foreground campus plates |
| 1.7–3.4s | Professor enters center mark; 2.0–2.2 steps/second, natural arm opposition, no foot sliding | Professor alpha walk plate plus shadow pass |
| 3.4–5.1s | Tokyo/Berlin establish middle depth; Rio/Nairobi clear the rear plane | Four matched alpha walk plates or one synchronized group plate |
| 5.1–6.8s | Group settles into arrival pose; camera lowers by a subtle simulated 2–3cm | Arrival idle loops and matched contact shadows |
| 6.8–7.6s | Crimson practical light bridges into the planning room; foreground crosses frame to motivate cut | Foreground occluder and planning-room first frame |

Recommended GSAP structure: one master timeline with labels `campus`, `professorIn`, `crewIn`, `arrival`, and `planningBridge`. Use `power2.out` for camera arrival, `sine.inOut` for atmospheric layers and linear playback for authored walk media. Do not tween static bodies horizontally as a substitute for walking.

## Academic chapter storyboards

### Professor — Paper Presentation

- Environment: tiered seminar room, projected paper title, lectern edge in foreground and audience silhouettes in background.
- Position/pose: right 42%; 3/4 toward projection; notes at waist, complete pointing hand visible.
- Storyboard: review notes (0–25%) → turn and indicate evidence (25–70%) → face audience in resolved stance (70–100%).
- Camera: 3% dolly-in plus 1.5° pan toward slide; no handheld shake.
- Information: event title and quote left; metadata below; never overlap face, hand or projected evidence.
- Trigger: pin for 140vh; scrub three approved states with 0.18 overlap; mobile uses resolved still with optional tap-through states.
- Required: three transparent poses or 4K alpha action video, seminar plate, audience foreground, projector-light and shadow passes.

### Tokyo — Coding Competition

- Environment: low-key coding lab, practical monitor light, keyboard foreground and secondary screens in deep background.
- Position/pose: right 44%, seated 3/4; both hands visible above keyboard.
- Storyboard: read prompt → focused typing/debug reaction → confident result reveal.
- Camera: 4% desk-level push with 12px maximum screen parallax.
- Information: left, above desk horizon; mobile uses a tight 3/4 still and non-scrubbed state labels.
- Trigger/assets: same 140vh pattern; requires three poses or alpha video, monitor plates, screen inserts, keyboard occluder and contact-shadow pass.

### Berlin — Technical Quiz

- Environment: quiz hall with podium/buzzer middle-ground, controlled audience bokeh and scoreboard background.
- Position/pose: right 40%; upright, one hand near buzzer and answer gesture within frame.
- Storyboard: listen → buzzer activation → measured answer.
- Camera: 2% push, then 1° rack-style reframing toward scoreboard; no simulated flash.
- Information: left 50%; mobile places resolved portrait above title.
- Trigger/assets: entrance at 15% viewport, states at 25/55/82% progress; requires action states, podium/buzzer, scoreboard and audience layers.

### Rio — Hackathon

- Environment: systems lab with workstation foreground, team silhouettes mid-plane and status wall behind.
- Position/pose: right 45%, seated or half-standing; hands and display line of sight must match.
- Storyboard: inspect failure → build/test → deployment confirmation.
- Camera: lateral 16px truck plus 3% push, damped with `power1.inOut`.
- Information: left; deployment status remains decorative until official event data exists.
- Trigger/assets: standard chapter pin; mobile uses final deployment still; requires three action states, screen inserts, lab plates and desk occluder.

### Nairobi — Project Expo

- Environment: bright exhibition floor, prototype table foreground, visitors middle-ground and booth signage background.
- Position/pose: right 43%; open demonstration posture with prop clearance.
- Storyboard: assemble → demonstrate mechanism → invite audience inspection.
- Camera: 2.5% arc impression from matched plates or true camera move; never fake an arc by distorting the character.
- Information: left with warmer practical light; mobile uses resolved demo still.
- Trigger/assets: standard chapter pin; requires prototype-safe hand poses or alpha video, booth/visitor plates, tabletop foreground and shadow pass.

## Production implementation

- GSAP + ScrollTrigger is recommended for pinned chapter progress, state crossfades and entrance synchronization after media approval.
- Three.js is not recommended for characters. Use it only for an approved GLB vault with 2K PBR base-color, normal, roughness and metallic maps; lazy-load it on registration.
- Keep the current CSS/view-timeline prototype as fallback. In `prefers-reduced-motion: reduce`, render only each resolved still and the final planning-room state.

## Developer implementation matrix

The timings below are frozen recommendations. Antigravity may tune performance thresholds, but should not alter narrative order or make transactional UI wait for cinematic motion.

### Five-character campus entrance

- **Source:** `Intro` and `CharacterPlaceholder` in `src/App.tsx`; `.intro-*` in `src/index.css`.
- **Status/assets:** camera/title CSS prototype complete; realistic walk pending five approved alpha walk plates, campus depth plates and contact shadows.
- **Trigger/timeline:** explicit Replay Intro or `?screen=intro`; `campus` 0–1.7s, `professorIn` 1.7–3.4s, `crewIn` 3.4–5.1s, `arrival` 5.1–6.8s, `planningBridge` 6.8–7.6s.
- **States/easing:** campus 106% → 110%, crew distant/off-frame → grounded arrival; `power2.out` camera, `sine.inOut` atmosphere, linear authored video.
- **GSAP:** one master timeline with labels; synchronize `<video>.currentTime` or frame sequence to labels, never fake walking by translating stills.
- **Three.js:** not necessary; only consider if approved rigged models and production budget justify full real-time lighting.
- **Mobile/reduced motion:** dedicated 3–4s portrait walk crop; reduced motion shows the approved final arrival still and immediate planning action.

### Planning-room transition and connecting lines

- **Source:** `PlanningRoom`; `.planning-room`, `.evidence-board`, `.red-thread`, `.plan-copy`.
- **Status/assets:** CSS room/progress prototype complete; photoreal bridge and SVG route plan pending.
- **Trigger/timeline:** entrance bridge or `?screen=planning`; room settle 0–0.6s, camera 0–4.3s, lines at 0.55/1.2/1.85s for 0.65s each, progress labels every 0.8s.
- **States/easing:** desk 102% → board 108%; lines 0% → 100% stroke; `power1.inOut` camera and `power2.out` lines.
- **GSAP:** scope timeline with `gsap.context`; animate native SVG `strokeDashoffset` rather than requiring the paid DrawSVG plugin.
- **Three.js:** none.
- **Mobile/reduced motion:** static board crop with fewer lines; reduced motion renders the complete network and final “Welcome” state immediately.

### Cinematic homepage reveal and character parallax

- **Source:** `Home`; `.hero-*`.
- **Status/assets:** hero composition/embers CSS prototype complete; approved ensemble cutouts and campus plates pending.
- **Trigger/timeline:** home mount; environment 0–0.6s, crew 0.15–0.95s staggered 70ms, title 0.3–1.1s, copy/actions 0.8–1.3s.
- **States/easing:** opacity 0 → 1, title +24px → 0, crew scale .985 → 1; `power3.out`. Pointer parallax is damped over 0.8s and limited to ±12px.
- **GSAP:** use `quickTo` for depth-plane x/y values and one reveal timeline; kill listeners/tweens on unmount.
- **Three.js:** none.
- **Mobile/reduced motion:** static portrait composition, no pointer parallax; reduced motion renders final state and hides embers.

### Five academic event chapters

- **Source:** `CinematicEventScenes`; `.cinematic-mission`, `.mission-*`; narrative states in `src/data/heist.ts`.
- **Status/assets:** entry reveal CSS prototype complete; academic action motion pending approved three-state cutouts or alpha videos and five environment packages.
- **Trigger/timeline:** `ScrollTrigger` per chapter, `start: "top top"`, pin for approximately 140vh; start 0–25%, action 25–70%, resolve 70–100%; 0.18 normalized overlap between crossfades.
- **States/easing:** copy +24px/opacity 0 → registered; character +3% x/opacity .25 → registered; state crossfades use `power1.inOut`, camera uses the event-specific movement in this document.
- **GSAP:** create one scoped timeline per chapter and use `matchMedia` for desktop/mobile/reduced-motion. Avoid retaining five decoded 4K videos simultaneously.
- **Three.js:** not recommended for characters.
- **Mobile/reduced motion:** standard stacked reveal or optional tap-through stills; reduced motion shows only the resolved approved frame.

### Decorative vault opening

- **Source:** `Registration`; `.vault`, `.vault-door`, `.vault-rings`, `.vault-handle`.
- **Status/assets:** CSS perspective prototype complete; optional photoreal GLB/PBR package pending.
- **Trigger/timeline:** Unlock Registration; approach 0–0.8s, latch/handle 0.55–0.9s, door 0.8–2.0s, form reveal 1.25–1.7s.
- **States/easing:** door 0° → −110° Y, form opacity 0 → 1; `power2.inOut`, matching existing `cubic-bezier(.7,0,.2,1)`.
- **GSAP:** animate CSS transform for the default production-safe route.
- **Three.js:** optional lazy-loaded vault scene only; glTF 2.0 door pivot, PBR textures, capped DPR and canvas disposed after leaving registration.
- **Mobile/reduced motion:** omit 3D door and prioritize form; reduced motion switches instantly to open/final state.

### Registration step transitions

- **Source:** `Registration`, `FormStep`, `Field`; `.form-step`, `.stepper`.
- **Status/assets:** CSS prototype complete; no production media required.
- **Trigger/timeline:** Continue/Edit buttons; outgoing 0–0.16s, state update, incoming 0.16–0.46s.
- **States/easing:** opacity 1/+0px → 0/−8px, then 0/+12px → 1/0; `power2.out`.
- **GSAP:** optional small scoped timeline; maintain focus on the new heading and never animate validation messages out of reach.
- **Three.js:** none.
- **Mobile/reduced motion:** same layout-aware fade; reduced motion performs immediate state swap and focus update.

### Digital pass reveal

- **Source:** `PassView`; `.pass-card`, `.pass-wrap`.
- **Status/assets:** CSS card and sheen prototype complete; optional foil map pending.
- **Trigger/timeline:** verified simulation → Reveal Digital Pass, or pass route mount; card 0–0.7s, details 0.3–0.9s, one sheen after 0.9s.
- **States/easing:** scale .96/opacity 0 → 1/1 using `power3.out`; sheen left → right linear.
- **GSAP:** reveal timeline only; ongoing sheen remains CSS and should pause when off-screen.
- **Three.js:** none.
- **Mobile/reduced motion:** reduced scale distance; reduced motion displays final card and removes sheen.

## Production/prototype boundary

- **Implemented prototype:** intro camera/title changes, planning progress atmosphere, hero embers/composition, chapter entry reveals, CSS vault opening, form entry, pass sheen and global reduced-motion overrides.
- **Pending production:** all original-character visual integration, realistic walking/idle/academic motion, photoreal environment compositing, SVG line routing, fine GSAP synchronization and optional 3D vault.
- **Not permitted as completion:** generic replacement characters, horizontal translation of static bodies presented as walking, or client-side payment status presented as provider verification.

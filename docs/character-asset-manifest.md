# HEIST Make Version 4 — Frozen Character Asset Manifest

No authorized original character assets were found during the Version 4 repository audit. Every live slot remains intentionally labeled and does not use a generated face, substitute actor, cartoon, geometric human or inaccurate likeness. This is the primary visual blocker.

| Character | Required portrait / expressions | Full-body / cutout | Walking / idle animation | Event-specific animation | Exact master delivery | Availability | Usage permission |
|---|---|---|---|---|---|---|---|
| Professor | Neutral, focused, presenting; front and 3/4 | Central standing pose; complete hands and shoes | 5–7s synchronized approach; 4–6s breathing idle | Review notes → point to slide → composed final stance | Portrait/expression: 1600×2000 PNG; body/cutout: 2400×3200 transparent PNG; motion: 3840×2160 ProRes 4444 or WebM alpha, 25fps | **Missing** | Not supplied / unverified |
| Tokyo | Neutral, focused, confident; front and 3/4 | Dynamic off-centre pose; complete hair, hands and shoes | Matched group walk; seated workstation idle | Read prompt → keyboard interaction → result reveal | Same exact dimensions and formats as Professor | **Missing** | Not supplied / unverified |
| Berlin | Neutral, listening, answering; front and 3/4 | Upright command pose; complete shoulders, hands and shoes | Matched group walk; composed standing idle | Listen → activate buzzer → measured answer gesture | Same exact dimensions and formats as Professor | **Missing** | Not supplied / unverified |
| Rio | Neutral, focused, relieved; front and 3/4 | Technical workstation pose; complete hands and shoes | Matched group walk; seated workstation idle | Inspect system → build/test → deployment confirmation | Same exact dimensions and formats as Professor | **Missing** | Not supplied / unverified |
| Nairobi | Neutral, determined, welcoming; front and 3/4 | Open demonstration pose; complete arms, prop clearance and shoes | Matched group walk; standing presentation idle | Assemble prototype → demonstrate → audience-ready final pose | Same exact dimensions and formats as Professor | **Missing** | Not supplied / unverified |

## Delivery requirements

- Supply documented authorization for website, promotional, event-day and social usage.
- Prefer lossless PNG masters and optimized WebP/AVIF derivatives; retain original color profiles.
- Motion must be a genuine recorded/animated walk cycle. A static layer translated across the screen is not acceptable.
- Capture all five characters with matching lens, camera height, key light direction, color temperature and ground plane.
- Include a separate contact-shadow pass or a clean reference frame for compositing.
- Use the same approved master assets in the entrance, planning room, hero and event chapters to preserve continuity.

## Repository placement contract

The machine-readable contract is at `public/assets/characters/asset-manifest.json`.

```text
public/assets/characters/
  professor|tokyo|berlin|rio|nairobi/
    portraits/
    full-body/
    cutouts/
    expressions/
    motion/walk/
    motion/idle/
    motion/academic/
```

File naming: `{character}_{purpose}_{pose-or-state}_{front-or-3q}_v01.{ext}`. Keep lossless masters outside the web bundle if they exceed delivery limits; commit only optimized derivatives. Do not place replacement likenesses in these folders.

## Placement and composition requirements

- **Entrance desktop:** 3840×2160 canvas, camera height 1.4–1.6m, 35–50mm full-frame equivalent. Professor occupies 54–60% of frame height on the central arrival mark. Tokyo and Berlin sit 6–10% behind the Professor; Rio and Nairobi sit a further 4–7% behind. Feet must share the photographed ground plane.
- **Entrance mobile:** dedicated 2160×2700 crop. Professor occupies 58–64% of frame height; supporting characters are staggered rather than scaled below 42%.
- **Hero desktop:** Professor central, 68–74% frame height; Tokyo/Berlin at 56–62%; Rio/Nairobi at 50–56%. Preserve the central 36% safe area for oversized `HEIST` lettering and the lower central action area.
- **Hero mobile:** 1080×1920 art direction; Professor behind the title, supporting cast at the side edges. Keep the central 72% × lower 38% free of faces and hands.
- **Chapter desktop:** character cutout occupies the right 40–46%, grounded at the bottom edge; event copy stays in the left 52%. Match the environment's key-light direction.
- **Contact shadow:** separate transparent 16-bit PNG, soft edge, perspective-matched, 3840×2160. Do not use a generic oval in final production.

Rigged character models are optional enhancements and are specified in `docs/production-asset-checklist.md` and `public/assets/models/README.md`. Campus, event-environment and decorative-vault requirements are included there so all production media can be accepted through one checklist.

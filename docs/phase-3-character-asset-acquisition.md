# HEIST — Phase 3 Original Character Asset Acquisition Plan

## 1. Purpose & Legal Boundary

The KPRIET HEIST symposium experience mandates the five *Money Heist* (*La Casa de Papel*) characters: **Professor**, **Tokyo**, **Berlin**, **Rio**, and **Nairobi**.

Per project policy:
- Unapproved copyrighted stills, clips, or screenshots **must not** be scraped, downloaded, or published to a public college website.
- Generic AI-generated faces, cartoon avatars, or primitive geometric humanoids **must not** be substituted for the required character slots.
- Until authorized files and written usage permissions are placed in `public/assets/characters/` and activated in `public/assets/characters/asset-manifest.json`, the frontend enforces `permissionStatus: "pending"` and renders labeled `CharacterPlaceholder` slots.

---

## 2. Investigated Legitimate Asset Sources

| Source Category | Provider / Channel | Typical Format & Resolution | Usage Rights & Public Website Restrictions | Estimated Cost | Animation Compatibility |
|---|---|---|---|---|---|
| **1. Official Streaming Press & Publicity** | Netflix Media Center (`media.netflix.com`) / Netflix Brand & Partnership Licensing | Promotional key art, episodic stills (JPEG/PNG ~2000–4000px); trailers (MP4/ProRes via press desk) | Press kits are restricted to **editorial journalism/review** only. Public college symposium promotion & commercial/event ticketing **require explicit written Netflix / Vancouver Media clearance**. | Free for press review; **custom/prohibitive** for commercial/promotional licensing | Static stills only unless promotional alpha/video footage is separately licensed |
| **2. Licensed Editorial Stock Agencies** | Getty Images, Alamy, Shutterstock Editorial (*La Casa de Papel* cast / promotional photos) | High-res JPEG/TIFF (typically 2400–4500px wide) | **Editorial Use Only** — explicitly prohibits promotional event marketing, ticketing pages, or implied endorsement without separate talent & IP clearances. | ~\$150–\$500+ per editorial license (still **not** cleared for public event promotion) | Static stills only; no alpha cutouts or walk/academic motion cycles |
| **3. Authorized Production / Fan-Club / Campus Collaborations** | User/College-supplied licensed photography or KPRIET-produced original cast shoot inspired by the red-coverall heist aesthetic (with written talent release & IP-safe props) | Custom studio RAW → `1600×2000` portraits, `2400×3200` transparent PNG/WebP cutouts, `3840×2160` 25fps WebM alpha / ProRes 4444 walk, idle, & academic clips | **Full commercial, promotional, web, and event-day rights** owned/cleared by KPRIET via signed talent release forms (note: avoid copyrighted Dalí mask/official show logos if Netflix IP clearance is not obtained; use custom KPRIET HEIST emblem/props). | Low / internal campus media-club production cost | **100% compatible** with all 7 entrance beats, hero parallax, and 3-state (`start`/`action`/`resolve`) academic chapters |
| **4. Licensed Realistic 3D Rigged Assets** | Custom commissioned photogrammetry/character artist or licensed MetaHuman/rigged character pipeline (glTF 2.0 `.glb`) | `glTF 2.0` (`.glb`, meter scale, Y-up, baked 2K PBR textures, `walk`/`idle`/academic clips) | Requires explicit IP license for likenesses; custom-rigged original cast avoids third-party IP infringement. | High (\$1,500–\$5,000+ & multi-week turnaround — exceeds 10-day deadline) | Compatible with Three.js / R3F if commissioned later; **not** recommended within the 10-day window |

---

## 3. Per-Character Acquisition & Specification Matrix

Every character below shares the same repository contract (`public/assets/characters/{character}/`) and requires documented written permission (`licenseRef`, `approvedPurposes`) before `asset-manifest.json` activates rendering.

| Character | Target Asset Set | Required Resolution & Format | Source Options | Public Website Permission & Restrictions | Cost | Animation Compatibility |
|---|---|---|---|---|---|---|
| **Professor** | Portraits (front, 3/4), full-body cutout, 5–7s walk plate, 4–6s idle loop, 3-state academic clip (`Paper Presentation`: review notes → point to evidence → resolved stance), contact-shadow pass | Portraits: `1600×2000` PNG/AVIF/WebP<br>Cutouts: `2400×3200` transparent PNG/AVIF/WebP<br>Motion: `3840×2160` 25fps WebM VP9/AV1 alpha + `1280×720` mobile WebM | 1. Authorized Netflix/Vancouver Media kit (requires written clearance)<br>2. User-supplied authorized files<br>3. KPRIET-cleared studio cast shoot | **Pending:** Netflix likeness requires written promotional clearance; KPRIET-cleared shoot requires signed talent release (`web`, `promotion`, `event-day`) | Press: N/A (un-cleared)<br>Editorial stock: \$150–\$500/still (non-promotional)<br>Campus studio: Internal | Full support: GSAP label-synced `<video>` (`campus`→`arrival`), hero central slot (`hc-0`), Paper Presentation 3-state ScrollTrigger |
| **Tokyo** | Portraits (front, 3/4), full-body cutout, matched group walk plate, seated workstation idle, 3-state academic clip (`Coding Competition`: read prompt → typing/debug → result reveal), shadow pass | Same master & mobile specs (`1600×2000`, `2400×3200`, `3840×2160` 25fps WebM alpha) | Same legitimate channels as Professor | Same promotional & talent release constraints | Same as Professor | Full support: GSAP `crewIn` depth plane, hero left flank (`hc-1`), Coding Competition 3-state ScrollTrigger |
| **Berlin** | Portraits (front, 3/4), full-body cutout, matched group walk plate, standing idle, 3-state academic clip (`Technical Quiz`: listen → buzzer activation → measured answer), shadow pass | Same master & mobile specs | Same legitimate channels as Professor | Same promotional & talent release constraints | Same as Professor | Full support: GSAP `crewIn` depth plane, hero inner-left (`hc-2`), Technical Quiz 3-state ScrollTrigger |
| **Rio** | Portraits (front, 3/4), full-body cutout, matched group walk plate, workstation idle, 3-state academic clip (`Hackathon`: inspect failure → build/test → deployment confirm), shadow pass | Same master & mobile specs | Same legitimate channels as Professor | Same promotional & talent release constraints | Same as Professor | Full support: GSAP `crewIn` depth plane, hero inner-right (`hc-3`), Hackathon 3-state ScrollTrigger |
| **Nairobi** | Portraits (front, 3/4), full-body cutout, matched group walk plate, presentation idle, 3-state academic clip (`Project Expo`: assemble → demonstrate → invite inspection), shadow pass | Same master & mobile specs | Same legitimate channels as Professor | Same promotional & talent release constraints | Same as Professor | Full support: GSAP `crewIn` depth plane, hero right flank (`hc-4`), Project Expo 3-state ScrollTrigger |

---

## 4. Recommended Path for the 10-Day Handover Deadline

1. **Immediate Action (Days 1–3):** Confirm with KPRIET organizing leadership whether official written likeness/promotional clearance from Netflix/rights holders exists or if the user/college has pre-authorized character files ready to supply.
2. **Practical Fallback if Official Netflix Clearance Is Unavailable (Days 3–6):** Shoot the **five KPRIET student/cast leads** styled in the iconic red-suit heist aesthetic (using custom KPRIET-branded heist masks/props rather than trademarked IP) under consistent 35–50mm lighting on a chroma/clean backdrop:
   - Captures all five portraits, full-body cutouts, synchronized campus walk clips, idle loops, and the 5 academic event clips in a single half-day studio session.
   - Guarantees 100% legal ownership for public web deployment, social media, and event-day banners.
3. **Drop-In Integration (No Code Rewrite Required):** Place exported AVIF/WebP/PNG and WebM alpha derivatives in `public/assets/characters/{character}/`, update `permissionStatus` to `"approved"` with `licenseRef` in `public/assets/characters/asset-manifest.json`, and the existing `CharacterSlot` + GSAP pipeline activates automatically.

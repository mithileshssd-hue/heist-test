# HEIST Make Version 4 — Production Asset Checklist

No item marked pending is included in the repository. Authorization must cover web, event promotion and event-day display.

## Essential launch assets

### Per character: Professor, Tokyo, Berlin, Rio and Nairobi

- [ ] Portrait master: 1600 × 2000 PNG, front and 3/4, neutral/focused/confident expressions.
- [ ] Full-body master: 2400 × 3200 transparent PNG, complete hands, hair, clothing and shoes.
- [ ] Optimized transparent cutouts: AVIF/WebP plus PNG fallback, each under 700 KB where visual quality permits.
- [ ] Walking plate: 3840 × 2160, 25fps, 5–7 seconds, ProRes 4444 master and WebM alpha delivery.
- [ ] Idle plate: 2160 × 2160, 25fps, seamless 4–6 second loop, alpha master/delivery.
- [ ] Academic action: 3840 × 2160 alpha video or three matched transparent states: start, action and resolve.
- [ ] Perspective-matched 16-bit transparent contact-shadow pass.
- [ ] Written usage approval and source/provenance record.

The five walk plates must share lens, camera height, ground plane, lighting direction, color temperature, cadence and arrival mark. Static sliding cutouts are not acceptable walking animation.

### Campus and event environments

- [ ] KPRIET campus wide plate: 3840 × 2160 AVIF/WebP.
- [ ] Matching campus middle-ground plate: 3840 × 2160 WebP.
- [ ] Campus foreground occluder: 3840 × 2160 transparent WebP/PNG.
- [ ] Mobile campus art direction: 2160 × 2700 AVIF/WebP.
- [ ] Five 3840 × 2160 event environments: seminar room, coding lab, quiz hall, systems lab and project expo floor.
- [ ] Matching foreground elements and practical-light passes for each event environment.
- [ ] Written location and photography approval.

## Optional enhancements

- [ ] Rigged character GLB/GLTF: glTF 2.0, meter scale, Y-up, named humanoid rig, compressed textures and `walk`/`idle`/academic clips.
- [ ] Decorative vault GLB: under 8 MB target with left-hinge pivot.
- [ ] Vault PBR textures: 2048² base color, normal, roughness and metallic; optional AO and KTX2 derivatives.
- [ ] Foil displacement/normal texture for the digital pass.
- [ ] Planning-room practical photography, paper textures and depth maps.

Character GLBs are optional because approved 2D masters and alpha motion plates deliver the required cinematic composition with lower runtime risk. Three.js should not be added merely because models exist.

## Integration acceptance checks

1. Verify authorization and checksum before import.
2. Confirm alpha edges at 100% and 200%, especially hair, fingers and shoes.
3. Confirm all feet and shadows register to the same ground line.
4. Test desktop and dedicated mobile crops; do not rely on one automatic crop.
5. Generate AVIF/WebP derivatives while retaining lossless masters outside the web bundle.
6. Measure the hero's Largest Contentful Paint and preload only the selected hero environment.
7. Verify reduced-motion final frames exist for every authored motion sequence.

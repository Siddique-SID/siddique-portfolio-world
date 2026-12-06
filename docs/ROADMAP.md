# Roadmap

## Done
- Marine Drive: the promenade, the bench and the Mumbai notebook, Departures, a street
  up to Churchgate, traffic that stops at the crossing, people, crows, spray and rain
- The flight cinematic: lamps become a runway, seat 23A, Heathrow, a cab past
  Manchester on the M62 (skippable)
- Liverpool waterfront: The Workbench, four project stops, an Arrivals sign back to Mumbai
- Portfolio page with project details and "Go there in the world"
- Lighting: sun shadows, bloom, crease ambient occlusion, wet reflections; day, dusk and night; rain
- Slots ready for the real character (GLB + Mixamo) and real sound

## Waiting on Siddique
- [ ] Photos from `PHOTO-SHOTLIST.md` → stylised model → Mixamo → `public/models/siddique.glb`
- [ ] Sound recordings → `public/audio/` + `manifest.json`
- [ ] Real links (CV, GitHub, LinkedIn, email) in `CONFIG.links`
- [ ] Mumbai coursework entries; MSc research, Al-Rahma and Pay & Slay AI details
- [ ] Product Image Finder: real example photos and the tool's output for the interactive demo

## Next build steps
- [ ] Run `node tools/fetch-osm.mjs`, then rebuild the Marine Drive curve, Churchgate
      streets and the Liverpool waterfront from the real OpenStreetMap footprints
- [ ] Product Image Finder interactive stop (pick between two photos, then see why the match is flagged)
- [ ] Hero props modelled in Blender (Departures gate, bench, Art Deco fronts, The Workbench)
- [ ] Career roadmap stop and the oversized SIDDIQUE wordmark at the end
- [ ] Performance pass for mid-range phones (quality setting, lighter shadows and bloom)
- [ ] Optional: pre-rendered flight footage (Higgsfield or similar) once the likeness exists,
      with model, clip length, attempts and total cost agreed before anything is generated

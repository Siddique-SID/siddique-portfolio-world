# Roadmap

## Done
- The Necklace (bay promenade): the bench and the coursework notebook, Departures, a street up to
  Gatehouse Station, traffic that stops at the crossing, people, crows, spray and rain
- The flight cinematic: lamps become a runway, seat 23A, Greyfield Airport, a cab along
  the Long Road through Millstone (skippable)
- Riverlight Docks: The Workbench, four project stops, an Arrivals sign back to The Necklace
- Original place names throughout (no real-world place names in the world)
- Hero props modelled in Blender: Departures gate, bench, Gatehouse Station, The Workbench, street lamps
- Portfolio page with project details and "Go there in the world"
- Lighting: sun shadows, bloom, crease ambient occlusion, wet reflections; day, dusk and night; rain
- Slots ready for the real character (GLB + Mixamo) and real sound

## Waiting on Siddique
- [ ] Photos from `PHOTO-SHOTLIST.md`, attached in the chat
- [ ] Sound recordings → `public/audio/` + `manifest.json`
- [ ] Real links (CV, GitHub, LinkedIn, email) in `CONFIG.links`
- [ ] Mumbai coursework entries; MSc research, Al-Rahma and Pay & Slay AI details
- [ ] Product Image Finder: real example photos and the tool's output for the interactive demo

## Next build steps
- [ ] Siddique's character: sculpt, rig and animate in Blender from his photos (Claude builds it)
- [ ] More Blender props: Art Deco frontages, dock warehouses, the plane, the corn cart
- [ ] Product Image Finder interactive stop (pick between two photos, then see why the match is flagged)
- [ ] Career roadmap stop and the oversized SIDDIQUE wordmark at the end
- [ ] Performance pass for mid-range phones (quality setting, lighter shadows and bloom)
- [ ] Optional: pre-rendered flight footage (Higgsfield or similar) once the likeness exists,
      with model, clip length, attempts and total cost agreed before anything is generated

## World rebuild in Blender (in progress, Dec 2026)
1. Done: The Necklace's Art Deco frontage (`tools/blender/build_deco.py`, 7 original variants, drawn as instances).
2. Next: the promenade (sea wall, breakwater blocks, railings, palms).
3. Gatehouse Station street and the shops.
4. Greyfield Airport, the plane and the cab.
5. Riverlight Docks: warehouses, quays, and an original red-brick clock-tower building.

## Scroll journey (index.html, Dec 2026)
Scroll-driven like a film: one progress value drives the car, camera shots, titles and cards.
1. Done: Chapter 1, Mumbai. Marine Drive at golden hour, the Queen's Necklace, breakwater, Art Deco frontage,
   his cherry-red modified coupe (original design, `tools/blender/build_car.py`), arrival at the Gateway of India
   (`tools/blender/build_landmarks.py`) with "About me".
2. Next: the flight (airport, take-off, window shot), then Liverpool landmarks (the red-brick university clock tower,
   the waterfront buildings), "My work" (Product Image Finder, MSc research, Al-Rahma, Pay & Slay), roadmap, SIDDIQUE wordmark.

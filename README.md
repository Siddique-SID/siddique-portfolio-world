# Siddique Sayed: playable portfolio

A playable 3D portfolio. Walk Marine Drive in Mumbai at dusk, open the purse at the
sea-facing bench, board at Departures, fly to London, take a cab past Manchester, and take
control again on the Liverpool waterfront, where the engineering work lives.

**AI Engineer** · Full Stack Engineer · Software Engineer

## Run it
```bash
npm install
npm run dev        # local dev server with hot reload
npm run build      # production build into dist/
npm run preview    # serve the build locally
```
The build uses relative paths, so `dist/` runs from any static host. Nothing is deployed
automatically. You choose when and where to publish (GitHub Pages, Netlify, Cloudflare
Pages and Vercel all work with `dist/`).

## Controls
| Desktop | Touch |
|---|---|
| WASD / arrows: move · Shift: run · Q: wave | Left side: joystick (push far to run) · Run / Wave buttons |
| E: interact · scroll: stroll along the path | Glowing prompt button |
| Drag: look · P: projects | Right side: look · View projects |
| T: day / dusk / night · R: rain · C: comic look | Time / Weather / Comic buttons |

## Project layout
```
index.html               page markup (HUD, panels, portfolio sheet)
src/main.js              the world: scenes, controller, camera, flight, Liverpool
src/character-glb.js     slot for the real character model (GLB + Mixamo clips)
src/styles.css           HUD and portfolio styles
public/models/           drop siddique.glb here (see docs/CHARACTER-PIPELINE.md)
public/audio/            drop real recordings here (see docs/SOUND.md)
tools/fetch-osm.mjs      pulls real street and building data from OpenStreetMap
docs/                    photo shot list, character, sound, roadmap
```

## Editing content
All portfolio text is in the `CONFIG` block at the top of `src/main.js`: links,
Mumbai coursework entries, project cards and stand-in colours. Nothing in there is invented.
Projects without details say so, and proposed AI agent, RAG and LLM work stays marked
*planned* until it is built.

## Rendering
Three.js r169 with toon materials and a custom post-processing pass:
- ink outlines
- halftone and hatching
- slightly offset colour, like a misprinted comic
- crease ambient occlusion
- bloom
- paper grain and speed lines

There are also real-time sun shadows, wet reflections at night, rain, and day, dusk and
night lighting that eases between modes. Characters animate on twos (12 times a second)
while the camera stays smooth.

See `docs/ROADMAP.md` for what's done and what's next.

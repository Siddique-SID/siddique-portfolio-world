# Siddique Sayed: playable portfolio

A playable 3D portfolio set in an original world. Walk **The Necklace**, a curved bay
promenade at dusk, and open the purse at the sea-facing bench. Board at Departures, fly to
**Greyfield Airport**, ride the **Long Road** through **Millstone**, and take control again
at **Riverlight Docks**, where the engineering work lives. Up the street from The Necklace
is **Gatehouse Station**.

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
index.html + src/scroll/ the scroll-driven journey (Mumbai → Liverpool); play.html is the free-roam game
src/main.js              the free-roam world: scenes, controller, camera, flight, Riverlight Docks
src/character-glb.js     clip-driven slot for outside models (GLB + Mixamo clips)
src/styles.css           HUD and portfolio styles
public/models/           siddique.glb (his Blender-built character) and world/ props
tools/blender/           build_car.py, build_landmarks.py, build_deco.py, build_character.py, build_world.py; tools/glb_to_gltf_json.py
public/audio/            drop real recordings here (see docs/SOUND.md)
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

## Hero props (Blender)
The Departures gate, the bench, Gatehouse Station, The Workbench and the street lamps are
modelled in Blender by `tools/blender/build_world.py` and exported as GLB. To change them,
edit the script and run it with Blender's Python. The game recolours their materials with its
own palette, so the comic look stays consistent.

See `docs/ROADMAP.md` for what's done and what's next.

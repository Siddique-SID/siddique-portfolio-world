# Character pipeline

## Siddique's model (in the game now)
`public/models/siddique.glb` is built in Blender by `tools/blender/build_character.py`:

```
python tools/blender/build_character.py          # Blender's Python (bpy 4.2)
python tools/glb_to_gltf_json.py public/models/siddique.glb   # optional: .gltf.json for hosts that refuse .glb
```

- **Likeness**, taken from his reference photos. The photos themselves are not stored in this
  repo. Height 163 cm, stocky build. Dense wavy-curly black hair with volume on top, a fringe
  falling forward and short faded sides. A short full beard, denser on the chin and joined to
  the moustache, and thick brows. Olive-green see-through rectangular glasses with silver rivets.
- **Outfit**: an oversized black hoodie with a kangaroo pocket, olive wide-leg trousers gathered
  at the ankle, and chunky white trainers. From the brief: silver AirPods Max round the neck and
  a crossbody leather strap.
- **Rig**: the bones use the same names and rest positions as the game's own procedural skeleton
  (`buildCharacter` in `src/main.js`). The game binds the skinned mesh straight to its joints
  (`bindRig`). That means every move the game already makes deforms the real model: walk, run,
  turn, stop, wave, sit, steadying the purse and fidgeting with the strap. No baked animation
  clips are needed, and it still animates on twos.
- **Skin weights** are computed in the script from simple per-part rules: torso, sleeves, legs,
  and rigid parts for the head, hands and shoes. To change his look, edit the script and rerun it.
  Colours are set in `CHAR_PALETTE` in `src/main.js` and matched by material name.
- **The purse** stays procedural, because it swings, sits in his lap and opens on the bench.
- **WindowHead**: an unskinned copy of the head in the same file, used for seat 23A in the
  flight cinematic.

## Using an outside model instead (Mixamo route)
Any other rigged, animated GLB still works through the clip-driven slot (`src/character-glb.js`).
Load it with `?model=./models/your-file.glb`, or replace `siddique.glb` with it.

### 1. Make the model (pick one)
- **Image-to-3D tool** (Meshy, Tripo, Rodin): upload photos 1, 5, 6 and 7 from
  `PHOTO-SHOTLIST.md`. Ask for a *stylised* result, export as **FBX or GLB**, and keep
  it under about 30k triangles. Check each tool's current pricing before you generate;
  most have a free tier.
- **3D artist**: send the full shot list and ask for a stylised, game-ready, rigged
  character under about 30k triangles, with the AirPods Max and the purse as separate meshes.

### 2. Rig and animate it with Mixamo (free with an Adobe account)
1. Go to mixamo.com and upload the FBX (or the GLB converted to FBX in Blender).
2. Place the markers (chin, wrists, elbows, knees, groin) and let Mixamo rig it.
3. Download these animations as **FBX, 30 fps, "In Place"** (except Sit, which you
   download as it is):
   - **Idle**: "Breathing Idle" or "Happy Idle"
   - **Walk**: "Walking"
   - **Run**: "Running" or "Jogging"
   - **Wave**: "Waving"
   - **Sit**: "Sitting" or "Sit To Stand", only the seated hold is used

### 3. Combine everything into one GLB in Blender
1. Import the rigged character FBX.
2. Import each animation FBX. In the Action Editor, rename each action to
   `idle`, `walk`, `run`, `wave` and `sit`, then assign them to the character's armature
   (push each one down to the NLA editor).
3. Delete the extra armatures that came in with the animation files.
4. File → Export → glTF 2.0 (.glb). Tick *Animations*, and pick *Export Deformation Bones Only* if it's offered.
5. Save the file as `public/models/siddique.glb`.

The loader matches clip names loosely ("Walking", "walk" and "Armature|walk" all work),
scales the model to 1.63 m and stands its feet on the ground. A clip that's missing
falls back to idle. Animations are updated on twos (12 times a second), the same as the
stand-in, to keep the comic rhythm.

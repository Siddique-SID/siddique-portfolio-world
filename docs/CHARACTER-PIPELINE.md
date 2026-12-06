# Real character pipeline

The game already has a slot for a real model. Put a rigged, animated file at
`public/models/siddique.glb` and the stand-in character is replaced automatically.
The purse is kept unless you set `CONFIG.character.keepPurseWithModel = false`.

To try any model without renaming it, add `?model=./models/your-file.glb` to the URL.

## 1. Make the model (pick one)
- **Image-to-3D tool** (Meshy, Tripo, Rodin): upload photos 1, 5, 6 and 7 from
  `PHOTO-SHOTLIST.md`. Ask for a *stylised* result, export as **FBX or GLB**, and keep
  it under about 30k triangles. Check each tool's current pricing before you generate;
  most have a free tier.
- **3D artist**: send the full shot list and ask for a stylised, game-ready, rigged
  character under about 30k triangles, with the AirPods Max and the purse as separate meshes.

## 2. Rig and animate it with Mixamo (free with an Adobe account)
1. Go to mixamo.com and upload the FBX (or the GLB converted to FBX in Blender).
2. Place the markers (chin, wrists, elbows, knees, groin) and let Mixamo rig it.
3. Download these animations as **FBX, 30 fps, "In Place"** (except Sit, which you
   download as it is):
   - **Idle**: "Breathing Idle" or "Happy Idle"
   - **Walk**: "Walking"
   - **Run**: "Running" or "Jogging"
   - **Wave**: "Waving"
   - **Sit**: "Sitting" or "Sit To Stand", only the seated hold is used

## 3. Combine everything into one GLB in Blender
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

## What still uses the stand-in
- The head in the plane window (seat 23A) still clones the stand-in head. Once the real
  model exists, that shot switches to it.

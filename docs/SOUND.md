# Real sound

The world generates its own ambience live (sea, traffic, city noise, rain, horns,
footsteps). Real recordings replace each layer as soon as they're added.

1. Put the audio files in `public/audio/` (MP3 or OGG; seamless loops of 30–90 seconds).
2. List them in `public/audio/manifest.json`:

```json
{ "files": [
  { "slot": "sea",       "file": "marine-drive-waves.mp3" },
  { "slot": "traffic",   "file": "mumbai-traffic.mp3" },
  { "slot": "rain",      "file": "monsoon-rain.mp3" },
  { "slot": "liverpool", "file": "mersey-waterfront.mp3" }
] }
```

Each slot's volume follows where you are: the sea gets louder near the railing, traffic
near the road, and the river is used in Liverpool. Any slot you leave out keeps the
generated sound.

## Where to get recordings
- **Your own phone recordings** are best. Record 2 minutes at Marine Drive and on the
  Liverpool waterfront. That's personal and it's yours.
- **Freesound.org**: search "Mumbai traffic", "Marine Drive waves", "monsoon rain" and
  "Mersey ferry". Use **CC0** clips, or CC-BY clips if you credit them on the site.
  Check each clip's licence.

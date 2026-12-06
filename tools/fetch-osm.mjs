// Download real building outlines and roads from OpenStreetMap (via the Overpass API)
// for the two playable areas. Output: public/data/osm-<area>.json
// Run on your own machine:  node tools/fetch-osm.mjs
// Data © OpenStreetMap contributors, ODbL. Credit it on the site when it's used.
import { writeFile, mkdir } from 'node:fs/promises';

const AREAS = {
  'marine-drive': [18.9300, 72.8170, 18.9620, 72.8300],   // south, west, north, east
  'liverpool-waterfront': [53.3990, -2.9980, 53.4110, -2.9880],
};
const ENDPOINT = 'https://overpass-api.de/api/interpreter';

for (const [name, [s, w, n, e]] of Object.entries(AREAS)) {
  const q = `[out:json][timeout:60];(way["building"](${s},${w},${n},${e});way["highway"](${s},${w},${n},${e});way["natural"="coastline"](${s},${w},${n},${e}););out geom tags;`;
  const res = await fetch(ENDPOINT, { method: 'POST', body: 'data=' + encodeURIComponent(q),
    headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  if (!res.ok) { console.error(name, res.status); continue; }
  const data = await res.json();
  const out = { name, bbox: [s, w, n, e], attribution: '© OpenStreetMap contributors (ODbL)', ways: [] };
  for (const el of data.elements) {
    if (el.type !== 'way' || !el.geometry) continue;
    const t = el.tags || {};
    out.ways.push({
      kind: t.building ? 'building' : t.highway ? 'road' : 'coast',
      levels: +t['building:levels'] || null, height: parseFloat(t.height) || null,
      highway: t.highway || null, name: t.name || null,
      pts: el.geometry.map(p => [+p.lat.toFixed(6), +p.lon.toFixed(6)]),
    });
  }
  await mkdir('public/data', { recursive: true });
  await writeFile(`public/data/osm-${name}.json`, JSON.stringify(out));
  console.log(name, out.ways.length, 'ways');
}

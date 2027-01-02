const fs = require('fs');
const turf = require('@turf/turf');
const { featureCollection, polygon } = require('@turf/helpers');

const STEP = 0.5;
const ANGLE = -25 * Math.PI / 180;
const JITTER = 0.2;
const cosA = Math.cos(ANGLE), sinA = Math.sin(ANGLE);
const r2 = (v) => Math.round(v * 100) / 100;

const rotate = (x, y, cx, cy) => {
  const dx = x - cx, dy = y - cy;
  return [cx + dx * cosA - dy * sinA, cy + dx * sinA + dy * cosA];
};

(async () => {
  const world = JSON.parse(fs.readFileSync('world_countries_simplified.geojson', 'utf8'));
  const plates = [];
  let pid = 0;

  for (const country of world.features || []) {
    const code = String(country.properties?.ADM0_A3 || country.properties?.adm0_a3 || 'UNK').toUpperCase();
    const name = country.properties?.NAME || country.properties?.name || 'Плита';
    const countryArea = turf.area(country) / 1e6;

    if (countryArea < 2500) {
      pid++;
      const p = JSON.parse(JSON.stringify(country));
      p.properties = { plate_id: 'PL' + pid, adm0_a3: code, plate_name: name, total_area: Math.round(countryArea) };
      plates.push(p);
      continue;
    }

    const bbox = turf.bbox(country);
    const [minX, minY, maxX, maxY] = bbox;
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const diag = Math.hypot(maxX - minX, maxY - minY);
    const half = diag / 2 + STEP;

    for (let u = -half; u < half; u += STEP) {
      for (let v = -half; v < half; v += STEP) {
        const center = rotate(cx + u + STEP / 2, cy + v + STEP / 2, cx, cy);
        try {
          if (!turf.booleanPointInPolygon(center, country)) continue;
        } catch (e) { continue; }

        const j = () => (Math.random() - 0.5) * JITTER;
        const j1 = j(), j2 = j(), j3 = j(), j4 = j();
        const p1 = rotate(cx + u, cy + v, cx, cy);
        const p2 = rotate(cx + u + STEP, cy + v, cx, cy);
        const p3 = rotate(cx + u + STEP, cy + v + STEP, cx, cy);
        const p4 = rotate(cx + u, cy + v + STEP, cx, cy);

        const a = [r2(p1[0] + j1), r2(p1[1] + j1)];
        const b = [r2(p2[0] + j2), r2(p2[1] + j2)];
        const c = [r2(p3[0] + j3), r2(p3[1] + j3)];
        const d = [r2(p4[0] + j4), r2(p4[1] + j4)];

        const cell = polygon([[[a[0], a[1]], [b[0], b[1]], [c[0], c[1]], [d[0], d[1]], [a[0], a[1]]]]);
        let clip;
        try { clip = turf.intersect(turf.featureCollection([cell, country])); } catch (e) { clip = null; }
        if (!clip) continue;
        const area = turf.area(clip) / 1e6;
        if (area < 50) continue;
        pid++;
        clip.properties = { plate_id: 'PL' + pid, adm0_a3: code, plate_name: name, total_area: Math.round(area) };
        plates.push(clip);
      }
    }
  }

  fs.writeFileSync('plates.geojson', JSON.stringify(featureCollection(plates)));
  console.log('Done. Plates:', plates.length);
})();

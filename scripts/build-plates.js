const fs = require('fs');
const turf = require('@turf/turf');
const { featureCollection, polygon } = require('@turf/helpers');

const STEP = 0.5;
const ANGLE = -25 * Math.PI / 180;
const JITTER = 0.04;
const cosA = Math.cos(ANGLE), sinA = Math.sin(ANGLE);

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
    const bbox = turf.bbox(country);
    const [minX, minY, maxX, maxY] = bbox;
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;

    const diag = Math.hypot(maxX - minX, maxY - minY);
    const half = diag / 2 + STEP;
    const stepC = STEP;

    for (let u = -half; u < half; u += stepC) {
      for (let v = -half; v < half; v += stepC) {
        const p1 = rotate(cx + u, cy + v, cx, cy);
        const p2 = rotate(cx + u + stepC, cy + v, cx, cy);
        const p3 = rotate(cx + u + stepC, cy + v + stepC, cx, cy);
        const p4 = rotate(cx + u, cy + v + stepC, cx, cy);
        const j = () => (Math.random() - 0.5) * JITTER;
        const cell = polygon([[
          [p1[0] + j(), p1[1] + j()],
          [p2[0] + j(), p2[1] + j()],
          [p3[0] + j(), p3[1] + j()],
          [p4[0] + j(), p4[1] + j()],
          [p1[0] + j(), p1[1] + j()]
        ]]);
        const center = [cx + u + stepC / 2, cy + v + stepC / 2];
        const centerRot = rotate(center[0], center[1], cx, cy);
        try {
          if (!turf.booleanPointInPolygon(centerRot, country)) continue;
        } catch (e) { continue; }
        let clip;
        try { clip = turf.intersect(turf.featureCollection([cell, country])); } catch (e) { clip = null; }
        if (!clip) continue;
        const area = turf.area(clip) / 1e6;
        if (area < 50) continue;
        pid++;
        clip.properties = {
          plate_id: 'PL' + pid,
          adm0_a3: code,
          plate_name: country.properties?.NAME || country.properties?.name || 'Плита',
          total_area: Math.round(area)
        };
        plates.push(clip);
      }
    }
  }

  fs.writeFileSync('plates.geojson', JSON.stringify(featureCollection(plates)));
  console.log('Done. Plates:', plates.length);
})();

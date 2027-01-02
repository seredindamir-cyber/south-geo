const fs = require('fs');
const turf = require('@turf/turf');
const { featureCollection, polygon } = require('@turf/helpers');

function cellPoly(lon, lat, dLon, dLat, jitter) {
  const j = () => (Math.random() - 0.5) * jitter;
  const x0 = lon + j(), x1 = lon + dLon + j();
  const y0 = lat + j(), y1 = lat + dLat + j();
  return polygon([[
    [x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]
  ]]);
}

(async () => {
  const world = JSON.parse(fs.readFileSync('world_countries_simplified.geojson', 'utf8'));
  const plates = [];

  const STEP = 0.15;
  const JITTER = 0.06;
  let pid = 0;

  for (const country of world.features || []) {
    const code = String(country.properties?.ADM0_A3 || country.properties?.adm0_a3 || 'UNK').toUpperCase();
    const bbox = turf.bbox(country);
    const [minX, minY, maxX, maxY] = bbox;

    for (let lon = minX; lon < maxX; lon += STEP) {
      for (let lat = minY; lat < maxY; lat += STEP) {
        const cell = cellPoly(lon, lat, STEP, STEP, JITTER);
        const center = turf.centerOfMass(cell);
        try {
          if (!turf.booleanPointInPolygon(center, country)) continue;
        } catch (e) { continue; }
        const clip = turf.intersect(turf.featureCollection([cell, country]));
        if (!clip) continue;
        const areaKm2 = turf.area(clip) / 1e6;
        if (areaKm2 < 20) continue;
        pid++;
        clip.properties = {
          plate_id: 'PL' + pid,
          adm0_a3: code,
          plate_name: country.properties?.NAME || country.properties?.name || 'Плита',
          total_area: Math.round(areaKm2)
        };
        plates.push(clip);
      }
    }
  }

  fs.writeFileSync('plates.geojson', JSON.stringify(featureCollection(plates)));
  console.log('Done. Plates:', plates.length);
})();

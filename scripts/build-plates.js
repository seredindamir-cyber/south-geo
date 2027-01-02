const fs = require('fs');
const turf = require('@turf/turf');
const { featureCollection, polygon } = require('@turf/helpers');

(async () => {
  const world = JSON.parse(fs.readFileSync('world_countries_simplified.geojson', 'utf8'));
  const plates = [];
  const STEP = 0.3;
  let pid = 0;

  for (const country of world.features || []) {
    const code = String(country.properties?.ADM0_A3 || country.properties?.adm0_a3 || 'UNK').toUpperCase();
    const bbox = turf.bbox(country);
    const [minX, minY, maxX, maxY] = bbox;

    for (let lon = minX; lon < maxX; lon += STEP) {
      for (let lat = minY; lat < maxY; lat += STEP) {
        const cell = polygon([[
          [lon, lat], [lon + STEP, lat], [lon + STEP, lat + STEP], [lon, lat + STEP], [lon, lat]
        ]]);
        const center = [lon + STEP / 2, lat + STEP / 2];
        if (!turf.booleanPointInPolygon(center, country)) continue;
        pid++;
        cell.properties = {
          plate_id: 'PL' + pid,
          adm0_a3: code,
          plate_name: country.properties?.NAME || country.properties?.name || 'Плита',
          total_area: Math.round(turf.area(cell) / 1e6)
        };
        plates.push(cell);
      }
    }
  }

  fs.writeFileSync('plates.geojson', JSON.stringify(featureCollection(plates)));
  console.log('Done. Plates:', plates.length);
})();

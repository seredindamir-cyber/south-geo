const fs = require('fs');
const turf = require('@turf/turf');
const area = require('@turf/area').default;
const { featureCollection } = require('@turf/helpers');

(async () => {
  const src = fs.readFileSync('ne_10m_admin_1_states_provinces.json', 'utf8');
  const gj = JSON.parse(src);
  const feats = gj.features || [];

  for (const f of feats) {
    try { f._area = area(f) / 1e6; } catch (e) { f._area = 0; }
  }

  const groups = {};
  for (const f of feats) {
    const code = String(f.properties?.adm0_a3 || 'UNK').toUpperCase();
    if (!groups[code]) groups[code] = [];
    groups[code].push(f);
  }

  let plateId = 0;
  const out = [];

  for (const code of Object.keys(groups)) {
    const list = groups[code].slice().sort((a, b) => b._area - a._area);
    const limit = (code === 'RUS') ? 100000 : 12000;
    let cur = [], curArea = 0, plates = [];

    for (const f of list) {
      if (cur.length && curArea + f._area > limit) {
        plates.push(cur);
        cur = [];
        curArea = 0;
      }
      cur.push(f);
      curArea += f._area;
    }
    if (cur.length) plates.push(cur);

    for (const pl of plates) {
      plateId++;
      let merged = null;
      for (const f of pl) {
        if (!merged) { merged = f; continue; }
        try { merged = turf.union(merged, f) || merged; } catch (e) {}
      }
      if (!merged) continue;
      merged.properties = {
        plate_id: 'PL' + plateId,
        adm0_a3: code,
        plate_name: pl[0]?.properties?.name || 'Плита',
        total_area: Math.round(pl.reduce((s, x) => s + x._area, 0)),
        regions_count: pl.length
      };
      delete merged._area;
      out.push(merged);
    }
  }

  const result = featureCollection(out);
  fs.writeFileSync('plates.geojson', JSON.stringify(result));
  console.log('Done. Plates:', out.length);
})();

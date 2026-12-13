// Descarga la previsión real de Open-Meteo (tiempo + oleaje, temperatura del mar y nivel del mar con marea)
// para todos los lugares y la guarda en js/live.json. La app la usa si no puede pedirla ella misma.
// Uso: node build/fetch-live.js
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
global.window = {}; require(path.join(root, 'js/data.js'));
const spots = window.DATA.spots;
const fresh = s => s.tipo === 'rio' || s.tipo === 'embalse';
const W = 'pressure_msl,wind_speed_10m,wind_direction_10m,cloud_cover,precipitation';
const M = 'wave_height,wave_direction,sea_surface_temperature,sea_level_height_msl';
const r1 = (a, k = 1) => a.map(v => v == null ? null : Math.round(v * k) / k);
async function get(url) { const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + (await r.text()).slice(0, 200)); return r.json(); }
(async () => {
  const lat = spots.map(s => s.lat).join(','), lon = spots.map(s => s.lon).join(',');
  const w = await get(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=${W}&past_days=2&forecast_days=8&timezone=GMT&timeformat=unixtime`);
  const sea = spots.filter(s => !fresh(s));
  const m = await get(`https://marine-api.open-meteo.com/v1/marine?latitude=${sea.map(s => s.lat).join(',')}&longitude=${sea.map(s => s.lon).join(',')}&hourly=${M}&past_days=1&forecast_days=8&timezone=GMT&timeformat=unixtime`);
  const out = { updated: Date.now(), spots: {} };
  spots.forEach((s, i) => {
    const h = w[i].hourly;
    out.spots[s.id] = { w: { t0: h.time[0], p: r1(h.pressure_msl, 10), ws: r1(h.wind_speed_10m), wd: r1(h.wind_direction_10m), cc: r1(h.cloud_cover), pr: r1(h.precipitation, 10) } };
  });
  sea.forEach((s, i) => {
    const h = m[i].hourly;
    if (!h || h.time == null) return;
    out.spots[s.id].m = { t0: h.time[0], wh: r1(h.wave_height, 10), wdir: r1(h.wave_direction), sst: r1(h.sea_surface_temperature, 10), sl: r1(h.sea_level_height_msl, 100) };
  });
  fs.writeFileSync(path.join(root, 'js/live.json'), JSON.stringify(out));
  const nulls = sea.filter(s => !out.spots[s.id].m || out.spots[s.id].m.sl.every(v => v == null)).map(s => s.id);
  console.log('ok', Object.keys(out.spots).length, 'lugares; bytes', fs.statSync(path.join(root, 'js/live.json')).size, '; sin nivel del mar:', nulls.join(',') || 'ninguno');
})().catch(e => { console.error(e.message); process.exit(1); });

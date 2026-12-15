// Descarga las fotos de tipos de señuelo (build/lure-photos.json) de Wikimedia Commons y guarda sus créditos.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const L = require('./lure-photos.json'), CF = path.join(root, 'js/credits.json'), cr = JSON.parse(fs.readFileSync(CF));
const UA = { headers: { 'User-Agent': 'fishing-static-site-builder/1.0' } };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function get(u) { for (let n = 0; n < 6; n++) { const r = await fetch(u, UA); if (r.ok) return r; await wait(15000); } throw new Error('sin respuesta: ' + u); }
const txt = h => (h || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
(async () => {
  for (const [k, t] of Object.entries(L)) {
    const key = 'lu-' + k, file = `images/${key}.jpg`;
    if (cr[key] && fs.existsSync(path.join(root, file))) continue;
    const j = await (await get('https://commons.wikimedia.org/w/api.php?format=json&action=query&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=960&titles=' + encodeURIComponent('File:' + t))).json();
    const i = Object.values(j.query.pages)[0].imageinfo?.[0]; if (!i) { console.log('no existe', t); continue; }
    const m = i.extmetadata, lic = m.LicenseShortName?.value || '';
    if (!/^(CC0|CC BY(-SA)? |Public domain)/i.test(lic)) { console.log('licencia no válida', t, lic); continue; }
    fs.writeFileSync(path.join(root, file), Buffer.from(await (await get(i.thumburl)).arrayBuffer()));
    cr[key] = { file, autor: txt(m.Artist?.value).slice(0, 80) || 'Autor no indicado', licencia: lic, url: i.descriptionurl };
    fs.writeFileSync(CF, JSON.stringify(cr)); console.log(key, lic, '|', cr[key].autor); await wait(2500);
  }
})();

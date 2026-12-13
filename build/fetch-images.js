// Descarga fotos reales con licencia libre (Wikimedia Commons) de especies y lugares, y guarda los créditos.
// Uso: node build/fetch-images.js   → images/*.jpg + js/credits.json
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'images');
fs.mkdirSync(out, { recursive: true });
global.window = {}; require(path.join(root, 'js/data.js'));
const UA = { 'User-Agent': 'MareaYPique-build/1.0 (personal fishing app; images with attribution)' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function J(url) { for (let i = 0; i < 6; i++) { const r = await fetch(url, { headers: UA }); if (r.ok) return r.json(); await sleep(r.status === 429 ? 15000 * (i + 1) : 2000); } throw new Error('fallo ' + url); }
const strip = h => String(h || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const OK = /^(cc0|cc[- ]by|cc[- ]by[- ]sa|public domain|pd)/i;

// Especie → título de Wikipedia (inglesa por nombre científico; algunas a mano)
const SPT = { raya: 'Raja clavata', mujol: 'Chelon labrosus', black_bass: 'Largemouth bass', lucioperca: 'Zander', trucha_comun: 'Brown trout', trucha_arcoiris: 'Rainbow trout', barbo: 'Barbus barbus', carpa: 'Common carp', siluro: 'Wels catfish', salmon: 'Atlantic salmon', perca: 'European perch', boga: 'Pseudochondrostoma polylepis', mero: 'Dusky grouper', calamar: 'Loligo vulgaris', sepia: 'Common cuttlefish', pulpo: 'Common octopus', carpin: 'Prussian carp', pez_gato: 'Black bullhead', cangrejo_rojo: 'Procambarus clarkii', cacho: 'Squalius pyrenaicus', tenca: 'Tench', gobio: 'Gobio lozanoi', alburno: 'Common bleak', lucio: 'Northern pike', lubina: 'European seabass', dorada: 'Gilt-head bream', sargo: 'Diplodus sargus', pargo: 'Pagrus pagrus', denton: 'Dentex dentex', serviola: 'Greater amberjack', palometa: 'Trachinotus ovatus', anjova: 'Bluefish', bonito: 'Atlantic bonito', caballa: 'Atlantic mackerel', jurel: 'Atlantic horse mackerel', lenguado: 'Common sole', corvina: 'Argyrosomus regius', baila: 'Dicentrarchus punctatus' };
// Lugar → artículo de Wikipedia en español
const PL = { emb_valmayor: 'Embalse de Valmayor', emb_santillana: 'Embalse de Santillana', emb_atazar: 'Embalse de El Atazar', emb_san_juan: 'Embalse de San Juan', emb_pedrezuela_vellon: 'Embalse de Pedrezuela', emb_riosequillo: 'Embalse de Riosequillo', emb_puentes_viejas: 'Embalse de Puentes Viejas', emb_pinilla: 'Embalse de Pinilla', emb_navacerrada: 'Embalse de Navacerrada', emb_picadas: 'Embalse de Picadas', emb_villar: 'Embalse de El Villar', emb_jarosa: 'Embalse de La Jarosa', emb_los_morales: 'Embalse de Los Morales', rio_lozoya_alto: 'Río Lozoya', rio_manzanares_pardo: 'Río Manzanares', rio_tajo_aranjuez: 'Río Tajo', rio_alberche: 'Río Alberche', rio_jarama_alto: 'Río Jarama', rio_guadarrama: 'Río Guadarrama', rio_henares: 'Río Henares', rio_tajuna: 'Río Tajuña', rio_cofio_alameda: 'Río Cofio', rio_perales: 'Río Perales', lago_casa_campo: 'Lago de la Casa de Campo', entrepenas: 'Embalse de Entrepeñas', buendia: 'Embalse de Buendía', bolarque: 'Embalse de Bolarque', burguillo: 'Embalse de El Burguillo', alto_tajo: 'Parque natural del Alto Tajo', alarcon: 'Embalse de Alarcón', contreras: 'Embalse de Contreras', el_vado: 'Embalse de El Vado', pontonalto: 'Embalse del Pontón Alto', azutan: 'Embalse de Azután', castrejon: 'Embalse de Castrejón', rosarito: 'Embalse de Rosarito', alcorlo: 'Embalse de Alcorlo', belena: 'Embalse de Beleña', linares_arroyo: 'Embalse de Linares del Arroyo', tormes_alto: 'Río Tormes', eresma_segovia: 'Río Eresma', tietar_avila: 'Río Tiétar', cega: 'Río Cega', jucar_cuenca: 'Río Júcar', 'delta-ebro': 'Delta del Ebro', mequinenza: 'Embalse de Mequinenza', 'rias-baixas': 'Rías Baixas', 'cabo-gata': 'Parque natural del Cabo de Gata-Níjar', tarifa: 'Tarifa', orellana: 'Embalse de Orellana', alcantara: 'Embalse de Alcántara', sella: 'Río Sella', albufera: 'Albufera de Valencia', 'costa-morte': 'Costa da Morte', menorca: 'Menorca', 'cap-creus': 'Cabo de Creus', narcea: 'Río Narcea', 'garcia-sola': 'Embalse de García de Sola', valdecanas: 'Embalse de Valdecañas', cijara: 'Embalse de Cíjara' };

async function pageImage(lang, title) {
  const d = await J(`https://${lang}.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageimages&piprop=name&titles=${encodeURIComponent(title)}`);
  const p = Object.values(d.query?.pages || {})[0]; return p?.pageimage || null;
}
async function fileInfo(name, w) {
  const d = await J(`https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=${w}&titles=${encodeURIComponent('File:' + name)}`);
  const p = Object.values(d.query?.pages || {})[0], ii = p?.imageinfo?.[0]; if (!ii) return null;
  const m = ii.extmetadata || {};
  return { mime: ii.mime, thumb: ii.thumburl, page: ii.descriptionurl, license: strip(m.LicenseShortName?.value), artist: strip(m.Artist?.value).slice(0, 80) };
}
(async () => {
  let credits = {}; try { credits = JSON.parse(fs.readFileSync(path.join(root, 'js/credits.json'), 'utf8')); } catch { }
  const jobs = [...Object.entries(SPT).map(([id, t]) => ['sp-' + id, 'en', t, 560]), ...Object.entries(PL).map(([id, t]) => ['pl-' + id, 'es', t, 960])];
  let ok = 0, skip = [];
  for (const [key, lang, title, w] of jobs) {
    if (credits[key]) { ok++; continue; }
    try {
      const f = await pageImage(lang, title); if (!f) { skip.push(key + ' (sin imagen)'); continue; }
      const i = await fileInfo(f, w); if (!i || !/jpeg|png|webp/.test(i.mime)) { skip.push(key + ' (' + (i?.mime || '?') + ')'); continue; }
      if (!OK.test(i.license)) { skip.push(key + ' (licencia ' + i.license + ')'); continue; }
      const ext = /png/.test(i.thumb) ? 'png' : /webp/.test(i.thumb) ? 'webp' : 'jpg';
      const file = `${key}.${ext}`, r = await fetch(i.thumb, { headers: UA });
      if (!r.ok) { skip.push(key + ' (descarga ' + r.status + ')'); continue; }
      fs.writeFileSync(path.join(out, file), Buffer.from(await r.arrayBuffer()));
      credits[key] = { file: 'images/' + file, autor: i.artist || 'Autor en Wikimedia Commons', licencia: i.license, url: i.page };
      ok++; await sleep(1500);
    } catch (e) { skip.push(key + ' (' + e.message.slice(0, 40) + ')'); }
  }
  fs.writeFileSync(path.join(root, 'js/credits.json'), JSON.stringify(credits, null, 0));
  const bytes = fs.readdirSync(out).reduce((a, f) => a + fs.statSync(path.join(out, f)).size, 0);
  console.log('descargadas', ok, 'de', jobs.length, '· MB', (bytes / 1e6).toFixed(1)); console.log('omitidas:', skip.join('; '));
})();

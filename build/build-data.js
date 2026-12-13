// Genera js/data.js a partir de la investigación (research/) y los perfiles de actividad del modelo.
// Uso: node build/build-data.js
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const R = JSON.parse(fs.readFileSync(path.join(root, 'research/spots_species.json'), 'utf8'));
const md = fs.readFileSync(path.join(root, 'research/bite_science.md'), 'utf8');
const MAD = JSON.parse(fs.readFileSync(path.join(root, 'research/madrid.json'), 'utf8'));
const ALR = JSON.parse(fs.readFileSync(path.join(root, 'research/alrededores.json'), 'utf8'));
// Especies de agua dulce del centro peninsular que faltaban (fichas propias; tallas y cupos de la web de la Comunidad de Madrid según la investigación)
const L = (tipo, modelo_ejemplo, color, peso_tamano, cuando) => ({ tipo, modelo_ejemplo, color, peso_tamano, cuando });
R.species.push(
 { id: 'cacho', nombre: 'Cacho', cientifico: 'Squalius pyrenaicus', tipo: 'rio', temporada_mejor: [4, 5, 6, 7, 8, 9, 10], veda_notas: 'Autóctono. En Madrid: 8 al día y 12 cm; los lunes, captura y suelta.', talla_minima_cm: 12, habitat: 'Pozas y corrientes lentas de ríos y arroyos de la cuenca del Tajo; bajo árboles y orillas sombreadas.', horas_mejores: 'Primeras y últimas horas; en verano, todo el día a la sombra.', condiciones_ideales: 'Agua clara a algo tomada, 14-24 °C, insectos cayendo al agua.', tecnicas: ['spinning ultraligero', 'mosca seca', 'pesca al toque con cebo'], senuelos: [L('cucharilla giratoria', 'Mepps Aglia nº 0-1', 'plata, cobre', '2-3 g', 'corriente y pozas, todo el día'), L('mosca seca / ninfa', 'hormiga, tricóptero', 'negro, marrón natural', 'anzuelo 14-18', 'eclosiones al atardecer'), L('minnow pequeño', 'Rapala CountDown 3 cm', 'natural', '3 cm', 'pozas con agua clara')], cebos_naturales: ['saltamontes', 'lombriz', 'pan', 'cereza en verano'], dificultad: 2, consejos: ['Acércate agachado: ve muy bien desde el agua.', 'Lanza aguas arriba y deja caer el señuelo con la corriente.'] },
 { id: 'tenca', nombre: 'Tenca', cientifico: 'Tinca tinca', tipo: 'embalse', temporada_mejor: [5, 6, 7, 8, 9], veda_notas: 'En Madrid: 8 al día y 18 cm.', talla_minima_cm: 18, habitat: 'Aguas quietas con fondo de fango y vegetación: lagunas, colas de embalse, charcas.', horas_mejores: 'Amanecer y anochecer; noche en verano.', condiciones_ideales: 'Agua templada (18-26 °C), calma, fondos con plantas.', tecnicas: ['flotador fino', 'feeder / method'], senuelos: [], cebos_naturales: ['lombriz', 'asticot', 'maíz', 'pan'], dificultad: 3, consejos: ['Ceba poco y en el mismo sitio; las burbujas finas delatan que está comiendo.', 'Picada lenta: espera a que el flotador se hunda del todo.'] },
 { id: 'gobio', nombre: 'Gobio', cientifico: 'Gobio lozanoi', tipo: 'rio', temporada_mejor: [4, 5, 6, 7, 8, 9], veda_notas: 'En Madrid: 8 al día y 8 cm.', talla_minima_cm: 8, habitat: 'Fondos de arena y grava en corrientes suaves.', horas_mejores: 'Todo el día.', condiciones_ideales: 'Agua clara y poco profunda.', tecnicas: ['pesca al coup con flotador', 'a fondo ligero'], senuelos: [], cebos_naturales: ['asticot', 'lombriz pequeña'], dificultad: 1, consejos: ['Ideal para iniciar a niños: anzuelo pequeño y cebo arrastrando por el fondo.'] },
 { id: 'alburno', nombre: 'Alburno', cientifico: 'Alburnus alburnus', tipo: 'embalse', temporada_mejor: [4, 5, 6, 7, 8, 9, 10], veda_notas: 'Exótica invasora: se puede pescar sin cupo ni talla y no se devuelve al agua.', talla_minima_cm: null, habitat: 'Capas altas de embalses y tramos lentos de río, en grandes bancos.', horas_mejores: 'Todo el día; mejor con luz y agua templada.', condiciones_ideales: 'Agua templada, superficie con algo de rizo.', tecnicas: ['flotador fino a media agua', 'coup'], senuelos: [], cebos_naturales: ['asticot', 'pan', 'pasta'], dificultad: 1, consejos: ['Pesca a poca profundidad y ceba con nube de pan.'] },
 { id: 'carpin', nombre: 'Carpín', cientifico: 'Carassius auratus / gibelio', tipo: 'embalse', temporada_mejor: [4, 5, 6, 7, 8, 9, 10], veda_notas: 'Exótica invasora: pescable sin cupo ni talla; no se devuelve al agua.', talla_minima_cm: null, habitat: 'Embalses, lagos urbanos y tramos lentos con fango.', horas_mejores: 'Mañana y tarde.', condiciones_ideales: 'Agua templada y calma.', tecnicas: ['flotador', 'feeder', 'method feeder'], senuelos: [], cebos_naturales: ['maíz', 'asticot', 'pan', 'masilla'], dificultad: 1, consejos: ['Muy abundante en lagos urbanos: buen sitio para probar montajes de feeder.'] },
 { id: 'pez_gato', nombre: 'Pez gato', cientifico: 'Ameiurus melas', tipo: 'embalse', temporada_mejor: [5, 6, 7, 8, 9], veda_notas: 'En Madrid NO es especie pescable según la orden 2026. En Castilla-La Mancha, verificar la orden de vedas.', talla_minima_cm: null, habitat: 'Fondos fangosos de embalses y tramos bajos.', horas_mejores: 'Anochecer y noche.', condiciones_ideales: 'Agua cálida y turbia.', tecnicas: ['a fondo con cebo'], senuelos: [], cebos_naturales: ['lombriz', 'hígado'], dificultad: 1, consejos: ['Cuidado con las espinas de las aletas pectorales y dorsal.'] },
 { id: 'cangrejo_rojo', nombre: 'Cangrejo rojo', cientifico: 'Procambarus clarkii', tipo: 'rio', temporada_mejor: [5, 6, 7, 8, 9], veda_notas: 'Exótica invasora: en Madrid pescable sin cupo; no se puede devolver al agua ni transportar vivo.', talla_minima_cm: null, habitat: 'Orillas con fango y vegetación en ríos lentos, lagunas y canales.', horas_mejores: 'Atardecer y noche.', condiciones_ideales: 'Agua cálida.', tecnicas: ['reteles donde estén autorizados'], senuelos: [], cebos_naturales: ['sardina', 'hígado'], dificultad: 1, consejos: ['Comprueba si los reteles están permitidos en ese tramo.'] }
);

// Perfiles de actividad por grupo (pesos en puntos del índice). La luz y la marea pesan más; solunar y luna, poco (evidencia baja).
const G = {
  costa: { g: 'Depredador de costa', base: 22, luz: 34, noche: 10, sol: 14, solunar: 7, lunaNoche: -4, marea: 26, llenante: 1.1, presion: .8, espuma: 1, turbia: .95, tomada: 1.12 },
  esparido: { g: 'Espárido y costeros de fondo', base: 24, luz: 20, noche: 4, sol: 6, solunar: 6, lunaNoche: 0, marea: 28, llenante: 1.15, presion: .6, espuma: 1, turbia: .9, tomada: 1.05 },
  pelagico: { g: 'Pelágico en banco', base: 20, luz: 38, noche: 0, sol: 12, solunar: 6, lunaNoche: 0, marea: 12, llenante: 1, presion: .6, turbia: .8, tomada: .95 },
  cefalopodo: { g: 'Cefalópodo', base: 16, luz: 24, noche: 26, sol: 10, solunar: 6, lunaNoche: -14, marea: 12, llenante: 1, presion: .4, turbia: .75, tomada: .9 },
  fondo: { g: 'Fondo marino', base: 22, luz: 18, noche: 18, sol: 8, solunar: 6, lunaNoche: -2, marea: 26, llenante: 1.1, presion: .6, turbia: 1.05, tomada: 1.1 },
  dulce: { g: 'Depredador de agua dulce', base: 22, luz: 36, noche: 4, sol: 16, solunar: 7, lunaNoche: 0, marea: 0, presion: 1, turbia: .85, tomada: 1.08 },
  ciprinido: { g: 'Ciprínido', base: 28, luz: 18, noche: 12, sol: 6, solunar: 6, lunaNoche: 0, marea: 0, presion: .6, turbia: 1, tomada: 1.1 },
  siluro: { g: 'Siluro (nocturno)', base: 22, luz: 20, noche: 28, sol: 12, solunar: 6, lunaNoche: 0, marea: 0, presion: .8, turbia: 1.1, tomada: 1.15 },
  salmonido: { g: 'Salmónido', base: 24, luz: 30, noche: 0, sol: 12, solunar: 6, lunaNoche: 0, marea: 0, presion: .7, turbia: .8, tomada: 1.15 }
};
// [grupo, Tmin, Topt, Tmax] (°C, estimaciones de la investigación; ver informe)
const P = {
  lubina: ['costa', 9, 17, 25], dorada: ['esparido', 12, 21, 28], sargo: ['esparido', 12, 19, 27], raya: ['fondo', 10, 16, 24],
  pargo: ['esparido', 14, 20, 27], denton: ['costa', 15, 21, 27], serviola: ['costa', 18, 23, 29], palometa: ['costa', 17, 22, 28],
  anjova: ['costa', 16, 21, 27], bonito: ['pelagico', 16, 20, 26], caballa: ['pelagico', 11, 17, 24], jurel: ['pelagico', 12, 18, 25],
  calamar: ['cefalopodo', 12, 16, 22], sepia: ['cefalopodo', 12, 17, 23], pulpo: ['fondo', 13, 19, 26], lenguado: ['fondo', 11, 17, 25],
  mujol: ['esparido', 12, 20, 28], corvina: ['fondo', 15, 21, 28], baila: ['costa', 14, 20, 27], black_bass: ['dulce', 8, 22, 30],
  lucio: ['dulce', 4, 13, 22], lucioperca: ['dulce', 6, 16, 25], trucha_comun: ['salmonido', 4, 12, 19], trucha_arcoiris: ['salmonido', 5, 14, 21],
  barbo: ['ciprinido', 8, 19, 27], carpa: ['ciprinido', 9, 22, 30], siluro: ['siluro', 12, 23, 30], salmon: ['salmonido', 5, 11, 18],
  perca: ['dulce', 6, 18, 26], boga: ['ciprinido', 8, 18, 26], mero: ['fondo', 15, 21, 27]
};
Object.assign(P, { cacho: ['ciprinido', 8, 18, 26], tenca: ['ciprinido', 12, 22, 28], gobio: ['ciprinido', 8, 17, 25], alburno: ['ciprinido', 10, 20, 28], carpin: ['ciprinido', 9, 22, 30], pez_gato: ['siluro', 14, 24, 30], cangrejo_rojo: ['siluro', 14, 24, 30] });
const extra = { lucioperca: { noche: 16 }, sepia: { noche: 12, luz: 26 } };
const species = R.species.map(s => {
  const p = P[s.id] || ['costa', 10, 18, 26];
  const prof = Object.assign({}, G[p[0]], extra[s.id] || {}, { temp: [p[1], p[2], p[3]] });
  return Object.assign({}, s, { grupo: p[0], prof });
});

// Zona marina/agua dulce de cada lugar: temperatura media mensual y marea aproximada (rango m, horas de pleamar tras tránsito lunar)
function zone(s) {
  const fresh = s.tipo === 'rio' || s.tipo === 'embalse' || !!s.area;
  if (fresh && s.area) return { sst: s.especies.includes('trucha_comun') ? 'montana' : 'interior', port: null };
  const c = s.comunidad;
  if (fresh) return { sst: (c === 'Asturias' || c === 'Cantabria' || c === 'Galicia') ? 'montana' : 'interior', port: null };
  if (c === 'Galicia') return { sst: 'galicia', port: { range: 3.0, est: 2.8 } };
  if (c === 'Asturias' || c === 'Cantabria' || c === 'País Vasco') return { sst: 'cantabrico', port: { range: 3.4, est: 3.2 } };
  if (c === 'Canarias') return { sst: 'canarias', port: { range: 2.0, est: 0.6 } };
  if (c === 'Andalucía') {
    if (s.lon < -5.75) return { sst: 'atlantico_sur', port: { range: 2.4, est: 1.7 } };
    if (s.lon < -5.2) return { sst: 'estrecho', port: { range: 1.4, est: 1.2 } };
    return { sst: 'alboran', port: { range: 0.4, est: 0.3 } };
  }
  if (c === 'Islas Baleares') return { sst: 'baleares', port: { range: 0.15, est: 0 } };
  if (c === 'Cataluña') return { sst: 'cataluna', port: { range: 0.2, est: 0 } };
  return { sst: 'levante', port: { range: 0.15, est: 0 } };
}
// Madrid y alrededores: lugares, cotos y vedados
const known = new Set(R.species.map(x => x.id));
const km = (a, b) => Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 85);
const base = R.spots.filter(x => !['buendia', 'rio-tajo'].includes(x.id));
const near = (list, p, d) => list.some(q => km(q, p) < d);
const mad = MAD.spots.map(x => Object.assign({}, x, { comunidad: 'Comunidad de Madrid', area: 'madrid', licencia_notas: x.normas_especificas }));
const alr = ALR.spots.filter(x => !near(mad, x, 2.5)).map(x => Object.assign({}, x, { area: 'alrededores', licencia_notas: x.normas_especificas }));
const comOf = c => c.comunidad || 'Comunidad de Madrid';
const cotos = [...MAD.cotos.map(c => Object.assign({ comunidad: 'Comunidad de Madrid', provincia: 'Madrid' }, c)), ...ALR.cotos].map(c => Object.assign({}, c, { especies: (c.especies || []).filter(e => known.has(e)) }));
const fromCotos = [];
for (const c of cotos) {
  if (c.lat == null || near([...mad, ...alr, ...fromCotos], c, 3)) continue;
  fromCotos.push({ id: 'coto-' + c.id, nombre: c.nombre, tipo: /embalse|laguna|pantano/i.test(c.rio_o_embalse + c.nombre) ? 'embalse' : 'rio', comunidad: comOf(c), provincia: c.provincia, municipio: c.municipio, lat: c.lat, lon: c.lon, especies: c.especies.length ? c.especies : ['trucha_comun'], tipo_agua: 'coto', area: c.comunidad === 'Comunidad de Madrid' || !c.comunidad ? 'madrid' : 'alrededores', mejor_epoca: c.temporada, descripcion: (c.rio_o_embalse || '') + (c.notas ? '. ' + c.notas : ''), tecnicas: c.tipo, acceso: c.como_reservar, licencia_notas: c.cupo, coto: c.id });
}
const all = [...base, ...mad, ...alr, ...fromCotos].map(x => Object.assign({}, x, { especies: x.especies.filter(e => known.has(e)) }));
// enlazar cada lugar con el coto más cercano (≤3 km) para ofrecer el botón de reservar
for (const x of all) if (!x.coto && x.area) { const c = cotos.filter(c => c.lat != null).sort((a, b) => km(a, x) - km(b, x))[0]; if (c && km(c, x) < 3) x.coto = c.id; }
const spots = all.map(s => { const z = zone(s); return Object.assign({}, s, { sst: z.sst, port: z.port && Object.assign({ lng: s.lon }, z.port) }); });
const regiones = [
  { comunidad: 'Comunidad de Madrid', normativa_resumen: MAD.normativa.resumen, norma_vigente: MAD.normativa.norma_vigente, url_norma: MAD.normativa.url_norma, licencia: MAD.licencia.como + ' ' + MAD.licencia.precio + ' ' + (MAD.licencia.interautonomica || ''), url_licencia: MAD.licencia.url_tramite, url_licencia_inmediata: MAD.licencia.url_respuesta_inmediata, url_reserva_cotos: 'https://www.comunidad.madrid/medio-ambiente/permisos-autorizaciones-pesca', como_reservar: 'Cotos trucheros del Lozoya (I-III): distribución previa en la sede electrónica. Tramos de pesca controlada y experimentales: aplicación de permisos de la Comunidad (enlazada desde la página de permisos). Embalses de sociedades (Santillana, Valmayor, El Vellón, La Jarosa, Aranjuez...): en la web de cada club.' },
  ...ALR.regiones];
const tramos = [...MAD.tramos_vedados.map(t => Object.assign({ provincia: 'Madrid', comunidad: 'Comunidad de Madrid' }, t)), ...ALR.tramos_vedados.map(t => Object.assign({ comunidad: t.provincia === 'Ávila' || t.provincia === 'Segovia' ? 'Castilla y León' : 'Castilla-La Mancha' }, t))];

// Markdown mínimo -> HTML (títulos, listas, negritas, párrafos, enlaces)
const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\[(verificado[^\]]*|conocimiento general[^\]]*|estimaci[^\]]*|anecd[^\]]*|foros[^\]]*|gu[ií]as[^\]]*)\]/gi, '<span class="pill">$1</span>').replace(/(https?:\/\/[^\s)]+)/g, '<a href="$1" rel="noopener">$1</a>');
function mdHtml(src) {
  const out = []; let list = false, sec = 0;
  for (const raw of src.split(/\r?\n/)) {
    const l = raw.trim();
    const close = () => { if (list) { out.push('</ul>'); list = false; } };
    if (!l) { close(); continue; }
    let m;
    if ((m = l.match(/^(#{1,4})\s+(.*)/))) { close(); const n = m[1].length; if (n === 1) continue; if (n === 2) sec++; out.push(`<h${n + 1} id="sec-${sec}${n > 2 ? '-' + out.length : ''}" style="margin:1.4em 0 .4em">${inline(m[2])}</h${n + 1}>`); continue; }
    if ((m = l.match(/^[-*]\s+(.*)/)) || (m = l.match(/^\d+\.\s+(.*)/))) { if (!list) { out.push('<ul>'); list = true; } out.push(`<li>${inline(m[1])}</li>`); continue; }
    if (l.startsWith('|')) { close(); out.push(`<p class="mut" style="font-family:monospace;font-size:13px;white-space:pre-wrap">${esc(l)}</p>`); continue; }
    close(); out.push(`<p>${inline(l)}</p>`);
  }
  if (list) out.push('</ul>');
  return out.join('\n');
}
const headings = [...md.matchAll(/^##\s+(.*)$/gm)].map((m, i) => ({ id: 'sec-' + (i + 1), t: m[1].replace(/^\d+\.\s*/, '') }));
const sciSources = [...new Set((md.match(/https?:\/\/[^\s)>\]]+/g) || []))];

const DATA = { aviso: R.aviso, licencias: R.licencias, fuentes: [...new Set([...(R.fuentes || []), ...sciSources, ...(MAD.fuentes || []), ...(ALR.fuentes || [])])], species, spots, cotos, regiones, tramos, madridMeta: MAD.meta, alrAviso: ALR.aviso, groups: G, science: { html: mdHtml(md), headings } };
try { DATA.photos = JSON.parse(fs.readFileSync(path.join(root, 'js/credits.json'), 'utf8')); } catch { DATA.photos = {}; }
fs.writeFileSync(path.join(root, 'js/data.js'), '// Generado por build/build-data.js — no editar a mano\nwindow.DATA = ' + JSON.stringify(DATA) + ';\n');
console.log('species', species.length, 'spots', spots.length, 'madrid', spots.filter(x=>x.area==='madrid').length, 'alrededores', spots.filter(x=>x.area==='alrededores').length, 'cotos', cotos.length, 'tramos', tramos.length, 'con coto', spots.filter(x=>x.coto).length, 'fuentes', DATA.fuentes.length, 'bytes', fs.statSync(path.join(root, 'js/data.js')).size);

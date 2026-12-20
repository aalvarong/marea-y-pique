// Copia en dist/ solo lo que necesita la web (para Cloudflare).
// También prepara el modo sin conexión (sw.js). Para retirarlo de todos los móviles: node build/dist.js --sin-offline
// Si hay código de AdSense en js/site.js, lo añade a la portada y crea ads.txt.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'dist');
global.window = {};
require('../js/site.js');
const S = window.SITE, legal = !!(S.titular && S.email);
const stop = m => { console.error('No se ha generado dist: ' + m); process.exit(1); };
if (S.adsense && !/^ca-pub-\d{16}$/.test(S.adsense)) stop("adsense debe ser 'ca-pub-' y 16 cifras (js/site.js).");
if (S.bloque && !/^\d+$/.test(S.bloque)) stop('bloque debe ser solo el número del bloque (js/site.js).');
if (S.adsense && !legal) stop('para usar anuncios rellena titular y email en js/site.js.');

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
for (const f of ['index.html', 'manifest.webmanifest', '404.html', 'robots.txt', 'js', 'fonts', 'images', ...(legal ? ['legal.html'] : [])]) fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });
fs.rmSync(path.join(out, 'js/live.json'), { force: true });   // copia antigua del tiempo: ya no se usa
const small = f => ['mini', 'media'].filter(d => !fs.existsSync(path.join(root, 'images', d, f)));
for (const f of fs.readdirSync(path.join(root, 'images'))) if (/^(sp|pl)-.*\.jpg$/.test(f) && small(f).length) stop('falta la versión pequeña de ' + f + '. Ejecuta: python build/photos.py');
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://mareaypique.com/</loc><lastmod>${today}</lastmod></url></urlset>\n`);
if (S.adsense) {
  const f = path.join(out, 'index.html');
  const code = `<meta name="google-adsense-account" content="${S.adsense}">\n<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${S.adsense}" crossorigin="anonymous"></script>\n</head>`;
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('</head>', code));
  fs.writeFileSync(path.join(out, 'ads.txt'), `google.com, ${S.adsense.slice(3)}, DIRECT, f08c47fec0942fa0\n`);
  console.log('AdSense añadido. Recuerda: con anuncios, Open-Meteo exige su plan comercial.');
}
if (!legal) console.log('Aviso: falta titular o email en js/site.js; legal.html no se publica.');

// ---------- modo sin conexión
const read = f => fs.readFileSync(path.join(out, f)), hash = fs2 => { const h = require('crypto').createHash('sha256'); for (const f of fs2) h.update(f).update(read(f)); return h.digest('hex').slice(0, 10); };
const list = d => fs.readdirSync(path.join(out, d), { withFileTypes: true }).filter(e => e.isFile()).map(e => d + '/' + e.name).sort();
if (process.argv.includes('--sin-offline')) {
  fs.writeFileSync(path.join(out, 'sw.js'), `self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('myp-')&&k!=='myp-data')await caches.delete(k);await self.registration.unregister();for(const c of await self.clients.matchAll({type:'window'}))c.navigate(c.url)})()));\n`);
  const f = path.join(out, 'index.html'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('<script src="js/offline.js"></script>', ''));
  console.log('Modo sin conexión retirado.');
} else {
  const f = path.join(out, 'index.html'), day = new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' });
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('<span id="f-ver"></span>', `<span id="f-ver"> Versión del ${day}.</span>`));
  const fotos = [...list('images'), ...list('images/mini'), ...list('images/media')], icons = fotos.filter(x => /icon-/.test(x));
  const web = ['index.html', ...(legal ? ['legal.html'] : []), 'manifest.webmanifest', ...list('js').filter(x => x.endsWith('.js')), ...list('fonts').filter(x => x.endsWith('.woff2')), ...icons];
  const tpl = fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8');
  const version = require('crypto').createHash('sha256').update(tpl + hash(web)).digest('hex').slice(0, 10);
  const files = web.map(x => x === 'index.html' ? './' : x);
  fs.writeFileSync(path.join(out, 'sw.js'), tpl.replace('__VERSION__', () => version).replace('__FOTOS__', () => hash(fotos)).replace('__FILES__', () => JSON.stringify(files)));
  console.log('Modo sin conexión: versión ' + version + ', ' + Math.round(web.reduce((n, x) => n + read(x).length, 0) / 1024) + ' KB sin comprimir.');
}
console.log('dist listo');

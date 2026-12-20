/* Modo sin conexión. Es una plantilla: build/dist.js rellena la versión y la lista de archivos.
   - La web (páginas, código, letra) se guarda entera y se abre siempre desde la copia.
   - Las fotos se guardan según se ven.
   - La previsión la guarda js/app.js en «myp-data».
   - Todo lo de fuera (Open-Meteo, Google, Amazon) pasa sin tocarse. */
const VERSION = '__VERSION__', FOTOS = 'myp-fotos-__FOTOS__', WEB = 'myp-web-' + VERSION, DATOS = 'myp-data';
const FILES = __FILES__;
const base = new URL('./', self.location).href;
const url = f => new URL(f, base).href;

// Una respuesta que viene de una redirección no sirve para abrir una página: se copia limpia.
async function get(f) {
  const r = await fetch(url(f), { cache: 'reload' });
  if (!r.ok) throw new Error(f + ' ' + r.status);
  return r.redirected ? new Response(await r.blob(), { headers: { 'Content-Type': r.headers.get('Content-Type') || 'text/html; charset=utf-8' } }) : r;
}

self.addEventListener('install', e => e.waitUntil((async () => {
  // si falla un solo archivo no se instala nada y sigue la versión anterior completa
  const all = await Promise.all(FILES.map(async f => [f, await get(f)]));
  const c = await caches.open(WEB);
  await Promise.all(all.map(([f, r]) => c.put(url(f), r)));
  if (!self.registration.active) await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('myp-') && ![WEB, FOTOS, DATOS].includes(k)) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('message', e => {
  if (e.data === 'activar') e.waitUntil(self.skipWaiting());
  // fotos que ya estaban a la vista antes de que esto se activara
  if (Array.isArray(e.data?.fotos)) e.waitUntil(Promise.all(e.data.fotos.filter(isPhoto).map(u => photo(new Request(u)).catch(() => {}))));
});

const isPhoto = u => u.startsWith(base + 'images/');
const EMPTY = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"><rect width="4" height="3" fill="#0f5266"/></svg>';
async function photo(req) {
  const c = await caches.open(FOTOS), key = req.url.split('?')[0], hit = await c.match(key);
  if (hit) return hit;
  try {
    // con la web bloqueada la conexión no falla: se queda esperando
    const r = await Promise.race([fetch(key), new Promise((_, no) => setTimeout(() => no(new Error('tiempo')), 12000))]);
    if (r.ok) c.put(key, r.clone()).catch(() => {});
    return r;
  } catch { return new Response(EMPTY, { headers: { 'Content-Type': 'image/svg+xml' } }); }
}

self.addEventListener('fetch', e => {
  const q = e.request;
  if (q.method !== 'GET' || !q.url.startsWith(base)) return;
  const path = q.url.slice(base.length).split(/[?#]/)[0];
  const file = q.mode === 'navigate' ? { '': './', 'index.html': './', legal: 'legal.html', 'legal.html': 'legal.html' }[path] : path;
  if (file !== undefined && FILES.includes(file)) e.respondWith(caches.open(WEB).then(c => c.match(url(file))).then(r => r || fetch(q)));
  else if (isPhoto(q.url)) e.respondWith(photo(q));
});

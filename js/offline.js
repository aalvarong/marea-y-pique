/* Activa el modo sin conexión (sw.js lo genera build/dist.js) y avisa cuando hay una versión nueva. */
(() => {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (ios && !app) document.querySelector('#f-ios').hidden = false;
  if (!('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker, bar = document.querySelector('#upd');
  let reg = null, asked = false, busy = false;
  for (const t of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(t, () => { busy = true; }, { once: true, passive: true });

  const ok = document.querySelector('#upd-ok');
  const apply = () => {
    if (!reg) return;
    asked = true; ok.disabled = true; ok.textContent = 'Actualizando…';
    if (!reg.waiting) { location.reload(); return; }
    reg.waiting.postMessage('activar');
    // si el navegador se lo toma con calma, recargar libera la versión vieja; la página siguiente remata el cambio
    setTimeout(() => { if (asked) { flag(1); location.reload(); } }, 2500);
  };
  const flag = v => { try { const had = sessionStorage.getItem('myp-upd'); if (v) sessionStorage.setItem('myp-upd', 1); else sessionStorage.removeItem('myp-upd'); return had; } catch { return null; } };
  // El navegador puede tardar hasta medio minuto en cambiar de versión: sola, la página solo se recarga
  // si el cambio es inmediato y nadie la ha tocado. Si no, se avisa y decide la persona.
  let quick = false;
  const applyQuiet = () => { quick = true; reg.waiting.postMessage('activar'); setTimeout(() => { if (quick) { quick = false; bar.hidden = false; } }, 1500); };
  sw.addEventListener('controllerchange', () => {
    if (asked || (quick && !busy)) { asked = quick = false; location.reload(); return; }
    sendPhotos();
  });
  // las fotos de la primera visita se cargaron antes de tener la copia: se guardan ahora
  function sendPhotos() {
    const fotos = performance.getEntriesByType('resource').map(r => r.name).filter(u => u.startsWith(new URL('images/', document.baseURI).href));
    if (fotos.length && sw.controller) sw.controller.postMessage({ fotos: [...new Set(fotos)] });
  }
  document.querySelector('#upd-ok').addEventListener('click', apply);
  document.querySelector('#upd-no').addEventListener('click', () => { bar.hidden = true; });

  async function start() {
    try { reg = await sw.register('sw.js', { updateViaCache: 'none' }); } catch { return; }
    // Si la versión nueva ya estaba lista al abrir, se pone sin preguntar. Con un enlace compartido o la
    // página ya en uso se pregunta, para no mover nada de sitio.
    if (flag(0) && !reg.waiting) { location.reload(); return; }
    const shared = performance.getEntriesByType('navigation')[0]?.name.includes('sitio=');
    if (reg.waiting && sw.controller) { if (busy || shared) bar.hidden = false; else applyQuiet(); }
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w.addEventListener('statechange', () => { if (w.state === 'installed' && sw.controller) bar.hidden = false; });
    });
    let last = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && Date.now() - last > 36e5) { last = Date.now(); reg.update().catch(() => {}); }
    });
    if (app && navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  }
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
})();

/* Anuncios y enlaces legales. Se configura en js/site.js */
(() => {
  const S = window.SITE || {};
  const test = new URLSearchParams(location.search).get('anuncios') === 'prueba';
  const ready = /^ca-pub-\d{16}$/.test(S.adsense) && /^\d+$/.test(S.bloque);

  if (S.titular && S.email) document.querySelector('#f-legal').hidden = false;
  const cons = document.querySelector('#f-consent');
  if (S.adsense) {
    cons.hidden = false;
    cons.addEventListener('click', () => {
      const fc = window.googlefc;
      if (fc && fc.showRevocationMessage) fc.showRevocationMessage();
      else location.href = 'legal.html#cookies';
    });
  }
  // Una ventana de la web taparía el aviso de consentimiento de Google sin dejar pulsarlo:
  // se cierra mientras el aviso está a la vista y se vuelve a abrir después.
  if (S.adsense) {
    let waiting = null;
    new MutationObserver(() => {
      const fc = document.querySelector('.fc-consent-root');
      const open = document.querySelector('dialog[open]');
      if (fc && open) { waiting = open; open.close(); }
      else if (!fc && waiting) { const d = waiting; waiting = null; if (!document.querySelector('dialog[open]')) d.showModal(); }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
  }
  if (!ready && !test) return;

  // Google necesita que el hueco sea visible para medirlo: se carga al abrir cada sección.
  function show() {
    const box = document.querySelector('.view.on .ad[hidden]');
    if (!box) return;
    box.hidden = false;
    const slot = box.querySelector('.adbox');
    if (test) { slot.classList.add('demo'); slot.textContent = 'Aquí irá un anuncio'; return; }
    const ins = document.createElement('ins');
    ins.className = 'adsbygoogle';
    ins.style.display = 'block';
    Object.assign(ins.dataset, { adClient: S.adsense, adSlot: S.bloque, adFormat: 'auto', fullWidthResponsive: 'true' });
    slot.append(ins);
    // Si Google no tiene anuncio, se retira el hueco.
    new MutationObserver(() => { if (ins.dataset.adStatus === 'unfilled') box.hidden = true, box.classList.remove('ad'); })
      .observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  }
  addEventListener('hashchange', show);
  show();
})();

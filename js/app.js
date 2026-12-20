{
const D = window.DATA, E = window.Engine;
const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const hm = d => d ? pad(d.getHours()) + ':' + pad(d.getMinutes()) : '—';
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const FD = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const store = { get(k, d) { try { const v = localStorage.getItem('myp-' + k); return v ? JSON.parse(v) : d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('myp-' + k, JSON.stringify(v)); } catch { } } };
const SP = Object.fromEntries(D.species.map(s => [s.id, s]));
const SPOT = Object.fromEntries(D.spots.map(s => [s.id, s]));
const isFresh = s => s.tipo === 'rio' || s.tipo === 'embalse';
const COTO = Object.fromEntries((D.cotos || []).map(c => [c.id, c]));
const ORD = ['Comunidad de Madrid', 'Castilla-La Mancha', 'Castilla y León'];
const comRank = c => { const i = ORD.indexOf(c); return i < 0 ? 9 : i; };
const AGUA = { libre: 'Aguas libres', coto: 'Coto', vedado: 'Vedado: prohibido pescar', mixto: 'Libre con tramos acotados o vedados' };
const PH = D.photos || {};
const spPhoto = id => PH['sp-' + id] || null;
const spotPhoto = p => PH['pl-' + p.id] ? Object.assign({ own: true }, PH['pl-' + p.id]) : (p.especies.map(spPhoto).find(Boolean) ? Object.assign({ own: false }, p.especies.map(spPhoto).find(Boolean)) : null);
const sized = (ph, d) => ph.file.replace('images/', 'images/' + d + '/');
const bg = ph => ph ? `background-image:url('${ph.file}')` : '';
const bgMini = ph => ph ? `background-image:url('${sized(ph, 'mini')}')` : '', bgCard = ph => ph ? `background-image:url('${sized(ph, 'media')}')` : '';
const credit = ph => ph ? `Foto: ${ph.autor} · ${ph.licencia} · Wikimedia Commons` : '';
let favs = store.get('favs', []), prefs = store.get('prefs', null);
const safeUrl = u => typeof u === 'string' && /^https:\/\//.test(u) ? u : null;
const TIPO = { 'mar-costa': 'Costa', 'mar-puerto': 'Puerto', playa: 'Playa', rio: 'Río', embalse: 'Embalse', delta: 'Delta', ria: 'Ría', mar: 'Mar', mixto: 'Mar y estuario' };
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const inSeason = (sp, m) => (sp.temporada_mejor || []).includes(m);

/* ---------- estado ---------- */
const firstVisit = !store.get('st', null);
const st = Object.assign({ spot: 'rias-baixas', sp: 'lubina', cond: { presion: 'estable', viento: 12, costa: false, nubes: 30, lluvia: 'no', agua: 'clara' } }, store.get('st', {}));
if (st.v !== 2) { st.v = 2; st.spot = 'emb_valmayor'; st.sp = 'black_bass'; }
if (!SPOT[st.spot]) st.spot = 'emb_valmayor'; if (!SP[st.sp]) st.sp = 'black_bass';
st.date = ymd(today()); st.temp = null;
// enlace compartido: ?sitio=…&especie=…
const qs = new URLSearchParams(location.search), linked = !!SPOT[qs.get('sitio')];
if (linked) { st.spot = qs.get('sitio'); if (SP[qs.get('especie')]) st.sp = qs.get('especie'); }
if (linked) history.replaceState(null, '', location.pathname + location.hash);
let touched = linked || !firstVisit;   // en la primera visita se abre el mejor sitio de hoy
if (!st.mode) st.mode = 'real';
const save = () => store.set('st', { spot: st.spot, sp: st.sp, cond: st.cond, mode: st.mode, v: 2 });

/* ---------- datos reales: Open-Meteo (tiempo, oleaje, temperatura del mar y nivel del mar con marea) ---------- */
let LIVE = null, liveSrc = '';
const LW = 'pressure_msl,wind_speed_10m,wind_direction_10m,cloud_cover,precipitation', LM = 'wave_height,wave_direction,sea_surface_temperature,sea_level_height_msl';
async function getJson(url, ms) { const ac = new AbortController(), tm = setTimeout(() => ac.abort(), ms); try { const r = await fetch(url, { signal: ac.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(tm); } }
async function fetchDirect() {
  const sea = D.spots.filter(x => !isFresh(x)), q = l => 'latitude=' + l.map(x => x.lat).join(',') + '&longitude=' + l.map(x => x.lon).join(',');
  const [w, m] = await Promise.all([
    getJson('https://api.open-meteo.com/v1/forecast?' + q(D.spots) + '&hourly=' + LW + '&past_days=2&forecast_days=8&timezone=GMT&timeformat=unixtime', 9000),
    getJson('https://marine-api.open-meteo.com/v1/marine?' + q(sea) + '&hourly=' + LM + '&past_days=1&forecast_days=8&timezone=GMT&timeformat=unixtime', 9000)]);
  const out = { updated: Date.now(), spots: {} };
  D.spots.forEach((x, i) => { const h = w[i].hourly; out.spots[x.id] = { w: { t0: h.time[0], p: h.pressure_msl, ws: h.wind_speed_10m, wd: h.wind_direction_10m, cc: h.cloud_cover, pr: h.precipitation } }; });
  sea.forEach((x, i) => { const h = m[i]?.hourly; if (h) out.spots[x.id].m = { t0: h.time[0], wh: h.wave_height, wdir: h.wave_direction, sst: h.sea_surface_temperature, sl: h.sea_level_height_msl }; });
  return out;
}
/* La última previsión se guarda en el dispositivo: la web se abre con ella al momento, y sirve sin cobertura. */
const SAVED = ['myp-data', new URL('prevision.json', document.baseURI).href], FRESH = 30 * 6e4, KEEP = 7 * 864e5;
async function readSaved() {
  try { const r = await (await caches.open(SAVED[0])).match(SAVED[1]), d = r && await r.json(), age = d ? Date.now() - d.updated : -1; return d?.spots && age > -6e4 && age < KEEP ? d : null; }
  catch { return null; }
}
async function writeSaved(d) { try { await (await caches.open(SAVED[0])).put(SAVED[1], new Response(JSON.stringify(d), { headers: { 'Content-Type': 'application/json' } })); } catch { } }
const whenSaved = ms => { const d = new Date(ms), n = Math.round((today() - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return (n <= 0 ? 'hoy' : n === 1 ? 'ayer' : 'el ' + DIAL[d.getDay()] + ' ' + d.getDate()) + ' a las ' + hm(d); };
let failed = false, loading = false;
function useLive(d) {
  LIVE = d; liveSrc = 'Open-Meteo, actualizado ' + whenSaved(d.updated);
  cache.clear(); for (const k in todayScores) delete todayScores[k];
}
// aviso bajo la cabecera: solo aparece si la previsión no está al día o no hay conexión
function renderNet() {
  const off = navigator.onLine === false, bar = $('#net'), old = LIVE && Date.now() - LIVE.updated > 2 * 864e5;
  const t = LIVE
    ? (off ? 'Sin conexión. ' : 'No se ha podido actualizar. ') + 'Ves la previsión guardada ' + whenSaved(LIVE.updated) + (old ? '; puede haber cambiado.' : '.')
    : (off ? 'Sin conexión. ' : 'No se ha podido cargar el tiempo. ') + 'Las horas se calculan sin datos reales de tiempo y mar.';
  const on = off || failed; bar.hidden = !on; $('#net-t').textContent = on ? t : '';
  $('#net-r').disabled = loading; $('#net-r').textContent = loading ? 'Probando…' : 'Reintentar';
}
async function refreshLive() {
  if (loading) return;
  loading = true; renderNet();
  let d = null;
  try { if (navigator.onLine !== false) d = await fetchDirect(); } catch { }
  loading = false; failed = !d;
  if (d) { useLive(d); writeSaved(d); }
  else if (!LIVE) setLiveMsg('No se pudieron cargar datos reales: usa el modo manual.');
  renderNet(); firstPick();
  if (d) route();
}
// hasta que la persona elige algo, se abre el mejor sitio de hoy
function firstPick() { if (touched) return; touched = true; const b = bestToday(DEF_PREFS); if (b) { setPlace(b.p.id, b.id); route(); } }
async function loadLive() {
  setLiveMsg('Cargando datos reales de Open-Meteo…');
  const s = await readSaved();
  if (s) { useLive(s); if (touched) route(); else firstPick(); }
  if (!s || Date.now() - s.updated > FRESH) await refreshLive(); else renderNet();
}
$('#net-r').addEventListener('click', refreshLive);
addEventListener('online', refreshLive); addEventListener('offline', renderNet);
// al volver a la web después de un rato: datos nuevos y, si ha cambiado el día, todo al día de hoy
const openedOn = ymd(today());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const writing = document.querySelector('dialog[open]') || ['#d-kg', '#d-cm', '#d-lure'].some(s => $(s)?.value);
  if (ymd(today()) !== openedOn && !writing) location.reload();
  else if (!LIVE || Date.now() - LIVE.updated > FRESH) refreshLive();
});
function setLiveMsg(t) { const el = $('#c-live'); if (el) el.textContent = t; }
// valor de una serie horaria en el instante t (interpolación lineal); null si no hay dato
function serie(arr, t0, t) { if (!arr) return null; const x = (t / 1000 - t0) / 3600, i = Math.floor(x); if (i < 0 || i + 1 >= arr.length) return null; const a = arr[i], b = arr[i + 1]; if (a == null || b == null) return a ?? b; return a + (b - a) * (x - i); }
function liveAt(spot, t) {
  const L = LIVE?.spots?.[spot.id]; if (!L || st.mode !== 'real') return null;
  const w = L.w, g = (k, tt = t) => serie(w[k], w.t0, +tt); const p = g('p'); if (p == null) return null;
  const H = 36e5, p3 = g('p', +t - 3 * H); let pmin = p; for (let k = 1; k <= 12; k++) { const v = g('p', +t - k * H); if (v != null) pmin = Math.min(pmin, v); }
  let rain48 = 0; for (let k = 0; k < 48; k++) rain48 += g('pr', +t - k * H) || 0;
  const m = L.m, gm = (k, tt = t) => m ? serie(m[k], m.t0, +tt) : null;
  return { p, trend: p3 == null ? 0 : p - p3, rise12: p - pmin, ws: g('ws'), wd: g('wd'), cc: g('cc'), pr: g('pr'), rain48, wh: gm('wh'), sst: gm('sst'), slAt: tt => gm('sl', tt) };
}
function condFrom(spot, x) {
  const fresh = isFresh(spot);
  const presion = x.trend <= -1 ? 'bajando' : x.trend >= .8 && x.rise12 >= 4 ? 'post-frente' : x.trend >= 1 ? 'subiendo' : 'estable';
  const agua = fresh ? (x.rain48 > 40 ? 'turbia' : x.rain48 > 12 ? 'tomada' : 'clara') : ((x.wh ?? 0) > 2 || x.rain48 > 30 ? 'tomada' : 'clara');
  return { presion, viento: x.ws ?? 10, nubes: x.cc ?? 30, lluvia: x.pr >= 2 ? 'fuerte' : x.pr >= .2 ? 'ligera' : 'no', agua, costa: !fresh && x.wh != null && x.wh >= .6 && x.wh <= 2.5, olas: fresh ? null : x.wh };
}
function realTide(spot, x, t) {
  if (!x || !spot.port || spot.port.range < .5) return null;
  const H = 36e5, h0 = x.slAt(+t); if (h0 == null) return null;
  let sum = 0, n = 0, mx = -99, mn = 99;
  for (let k = -12; k <= 12; k++) { const v = x.slAt(+t + k * H); if (v == null) continue; sum += v; n++; if (Math.abs(k) <= 7) { mx = Math.max(mx, v); mn = Math.min(mn, v); } }
  const a1 = x.slAt(+t + H / 2), a0 = x.slAt(+t - H / 2); if (a1 == null || a0 == null || n < 12) return null;
  const a = Math.max(.05, (mx - mn) / 2), spring = Math.max(0, Math.min(1, (2 * a / spot.port.range - .6) / .8));
  return { h: h0 - sum / n, rate: a1 - a0, a, spring, coef: Math.round(45 + 70 * spring), real: true };
}

/* ---------- cálculo ---------- */
function sstFor(spot, date) {
  const a = E.SST[spot.sst], m = date.getMonth(), f = (date.getDate() - 15) / 30;
  const n = f >= 0 ? (m + 1) % 12 : (m + 11) % 12;
  return Math.round((a[m] + (a[n] - a[m]) * Math.abs(f)) * 2) / 2;
}
const cache = new Map();
function forecast(spotId, spId, day, cond, temp) {
  const spot = SPOT[spotId], sp = SP[spId];
  const key = [spotId, spId, day.valueOf(), JSON.stringify(cond), temp, st.mode, LIVE?.updated].join('|');
  if (cache.has(key)) return cache.get(key);
  const ev = E.dayEvents(day.valueOf(), spot.lat, spot.lon);
  const ill = E.moonIllum(new Date(day.valueOf() + 12 * 36e5));
  const port = isFresh(spot) ? null : spot.port;
  const wt = temp ?? sstFor(spot, day);
  const m = day.getMonth() + 1;
  const season = !sp.temporada_mejor?.length ? .7 : inSeason(sp, m) ? 1 : .82;
  const ctx = { ev, prof: sp.prof, cond, port, ill, waterTemp: wt, sunAltAt: t => E.sunAlt(t, spot.lat, spot.lon) };
  const lx = new Map(), LX = t => { if (!lx.has(+t)) lx.set(+t, liveAt(spot, t)); return lx.get(+t); };
  if (LIVE && st.mode === 'real') {
    ctx.condAt = t => { const x = LX(t); return x ? condFrom(spot, x) : cond; };
    ctx.tideAt = t => port ? realTide(spot, LX(t), t) : null;
    ctx.waterTempAt = t => { const x = LX(t); return temp ?? (x?.sst ?? wt); };
  }
  const pts = [];
  for (let i = 0; i <= 96; i++) {
    const t = new Date(day.valueOf() + i * 9e5);
    const r = E.score(t, ctx);
    pts.push({ t, v: Math.max(2, Math.min(100, r.v * season)), parts: r.parts, mult: r.mult, tide: port ? (ctx.tideAt?.(t) || E.tide(t, port)) : null, live: ctx.condAt ? LX(t) : null, cond: ctx.condAt ? ctx.condAt(t) : cond });
  }
  // ríos y embalses: solo cuenta el horario de pesca, de 1 h antes del amanecer a 1 h después del anochecer
  const t1 = isFresh(spot) && ev.sunrise ? +ev.sunrise - 36e5 : -Infinity, t2 = isFresh(spot) && ev.sunset ? +ev.sunset + 36e5 : Infinity, ok = k => +pts[k].t >= t1 && +pts[k].t <= t2;
  const sorted = pts.filter((p, k) => ok(k)).map(p => p.v).sort((a, b) => b - a);
  const dayScore = Math.round(sorted.slice(0, 16).reduce((a, b) => a + b, 0) / 16);
  // ventanas: máximos locales, ±zona con v >= pico-9
  const wins = [];
  const used = new Set();
  const order = pts.map((p, i) => i).filter(ok).sort((a, b) => pts[b].v - pts[a].v);
  for (const i of order) {
    if (used.has(i) || wins.length >= 3) continue;
    let a = i, b = i; const lim = pts[i].v - 9;
    while (a > 0 && ok(a - 1) && pts[a - 1].v >= lim && !used.has(a - 1)) a--;
    while (b < 96 && ok(b + 1) && pts[b + 1].v >= lim && !used.has(b + 1)) b++;
    for (let k = Math.max(0, a - 4); k <= Math.min(96, b + 4); k++) used.add(k);
    if (pts[i].v < 25 && wins.length) break;
    wins.push({ a: pts[a].t, b: pts[b].t, peak: pts[i].t, v: Math.round(pts[i].v), i });
  }
  const noon = pts[48]; const r = { spot, sp, ev, ill, pts, dayScore, wins, wt: noon.live?.sst != null && temp == null ? Math.round(noon.live.sst * 2) / 2 : wt, season, port, real: !!noon.live, realTide: !!noon.tide?.real };
  if (cache.size > 400) cache.clear();
  cache.set(key, r); return r;
}
const verdict = v => v >= 75 ? 'Excelente' : v >= 60 ? 'Muy bueno' : v >= 45 ? 'Bueno' : v >= 30 ? 'Regular' : 'Flojo';
const phaseName = p => p < .03 || p > .97 ? 'Luna nueva' : p < .22 ? 'Creciente' : p < .28 ? 'Cuarto creciente' : p < .47 ? 'Gibosa creciente' : p < .53 ? 'Luna llena' : p < .72 ? 'Gibosa menguante' : p < .78 ? 'Cuarto menguante' : 'Menguante';

/* ---------- colores y dibujos ---------- */
const COL = [['chartreuse', '#c6e63a'], ['fluor', '#d6f53a'], ['blanc', '#f4f4ef'], ['perla', '#efece2'], ['plat', '#c3ccd3'], ['sardin', '#93acbd'], ['anchoa', '#a2b5c2'], ['anchovy', '#a2b5c2'], ['holo', '#cfd6e6'], ['verde', '#4f8f57'], ['negr', '#1b1b1d'], ['black', '#1b1b1d'], ['roj', '#d23b2b'], ['naranja', '#ff7a2a'], ['firetiger', '#f08a1c'], ['rosa', '#f08bb2'], ['amarill', '#f2d23a'], ['azul', '#2b5fd1'], ['marr', '#8a5a2b'], ['cangrejo', '#9a6a3a'], ['calabaza', '#a0602a'], ['dorad', '#d4a640'], ['oro', '#d4a640'], ['morad', '#6b3fa0'], ['natural', '#8fa38f'], ['ghost', '#e0e6e2'], ['lumin', '#e9f7c9'], ['ayu', '#9aa86a'], ['caballa', '#4f7f8f'], ['camar', '#e7a07e'], ['gamba', '#e7a07e'], ['pulpo', '#b9555d']];
function colorsOf(txt) { const t = (txt || '').toLowerCase(); const out = []; for (const [k, c] of COL) if (t.includes(k) && !out.includes(c)) out.push(c); return out.length ? out : ['#8fa38f', '#e6ebe8']; }
function lureSvg(l) {
  const [a, b = '#eef1f0'] = colorsOf(l.color), t = (l.tipo || '').toLowerCase();
  if (/jibion|egi|calamar|potera/.test(t)) return `<svg viewBox="0 0 64 36" aria-hidden="true"><path d="M8 18 Q18 8 40 12 L48 18 L40 24 Q18 28 8 18z" fill="${a}"/><path d="M8 18 Q20 20 40 18" stroke="${b}" stroke-width="3" fill="none"/><g stroke="#666" stroke-width="1.2">${[0, 1, 2, 3].map(i => `<path d="M48 18 l8 ${-6 + i * 4}"/>`).join('')}</g><circle cx="14" cy="16" r="2" fill="#111"/></svg>`;
  if (/vinilo|shad|paddle|gusano|texas|craw|cangrejo/.test(t)) return `<svg viewBox="0 0 64 36" aria-hidden="true"><circle cx="11" cy="18" r="6" fill="#6b6f73"/><path d="M14 13 Q36 10 48 16 L58 10 L56 26 L48 20 Q36 26 14 23z" fill="${a}"/><path d="M16 20 Q34 23 47 19" stroke="${b}" stroke-width="3" fill="none"/><circle cx="10" cy="16.5" r="1.6" fill="#ffc24a"/></svg>`;
  if (/cucharilla|spinner|giratoria/.test(t)) return `<svg viewBox="0 0 64 36" aria-hidden="true"><path d="M6 18 H26" stroke="#888" stroke-width="1.5"/><ellipse cx="22" cy="14" rx="6" ry="9" fill="${a}" transform="rotate(-25 22 14)"/><path d="M28 18 Q38 12 48 18 Q38 24 28 18z" fill="${b}"/><path d="M48 18 l6 -4 M48 18 l6 4" stroke="#666" stroke-width="1.5"/></svg>`;
  if (/jig|metal|cuchar/.test(t)) return `<svg viewBox="0 0 64 36" aria-hidden="true"><path d="M8 18 Q22 9 50 15 Q56 18 50 21 Q22 27 8 18z" fill="${a}"/><path d="M12 18 Q28 21 50 18" stroke="${b}" stroke-width="2.5" fill="none"/><path d="M8 18 l-4 -4 M8 18 l-4 4" stroke="#666" stroke-width="1.5"/></svg>`;
  if (/popper|superficie|walker|stick|pencil|paseante/.test(t)) return `<svg viewBox="0 0 64 36" aria-hidden="true"><path d="M6 18 Q8 10 30 11 Q52 12 58 18 Q52 24 30 25 Q8 26 6 18z" fill="${b}"/><path d="M8 15 Q30 9 57 17" stroke="${a}" stroke-width="5" fill="none"/><circle cx="14" cy="17" r="2.2" fill="#111"/><path d="M2 30 Q16 26 30 30 T62 30" stroke="#3cc6b8" stroke-width="1.5" fill="none"/></svg>`;
  if (/mosca|ninfa/.test(t)) return `<svg viewBox="0 0 64 36" aria-hidden="true"><path d="M20 22 Q32 6 46 16" stroke="${a}" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M22 20 Q34 26 44 18" stroke="${b}" stroke-width="3" fill="none"/><path d="M46 16 q6 6 0 12" stroke="#777" stroke-width="1.5" fill="none"/></svg>`;
  return `<svg viewBox="0 0 64 36" aria-hidden="true"><path d="M6 18 Q10 8 32 9 Q50 10 54 18 Q50 26 32 27 Q10 28 6 18z" fill="${b}"/><path d="M8 15 Q30 7 53 16" stroke="${a}" stroke-width="6" fill="none"/><path d="M6 19 L0 24 L4 18z" fill="#c9d0d4" opacity=".8"/><circle cx="13" cy="16" r="2.4" fill="#111"/><path d="M54 18 l6 -3 M54 18 l6 3" stroke="#666" stroke-width="1.5"/></svg>`;
}
const GCOL = { costa: '#4a7d93', esparido: '#a9b7bf', pelagico: '#2f6f8a', cefalopodo: '#c98aa0', fondo: '#b39a74', dulce: '#5f8a4a', ciprinido: '#b8913c', siluro: '#5b5f55', salmonido: '#9a8a7a' };
function fishSvg(sp) {
  const c = GCOL[sp.grupo] || '#6b8a94';
  if (sp.grupo === 'cefalopodo') return `<svg class="fish" viewBox="0 0 200 70" aria-hidden="true"><path d="M20 35 Q50 12 120 22 L132 35 L120 48 Q50 58 20 35z" fill="${c}"/><path d="M24 30 Q60 20 118 26" stroke="#fff6" stroke-width="3" fill="none"/>${[0, 1, 2, 3, 4].map(i => `<path d="M132 35 Q160 ${22 + i * 6} 186 ${18 + i * 9}" stroke="${c}" stroke-width="3" fill="none"/>`).join('')}<circle cx="122" cy="31" r="3" fill="#111"/></svg>`;
  return `<svg class="fish" viewBox="0 0 200 70" aria-hidden="true"><path d="M150 35 L190 14 L182 35 L190 56z" fill="${c}"/><path d="M14 36 Q40 10 100 12 Q146 14 158 35 Q146 56 100 58 Q40 60 14 36z" fill="${c}"/><path d="M18 38 Q60 52 150 38" stroke="#ffffff55" stroke-width="7" fill="none"/><path d="M70 13 Q90 2 120 14z" fill="${c}"/><path d="M28 30 Q34 36 30 44" stroke="#0003" stroke-width="2" fill="none"/><circle cx="26" cy="31" r="3.4" fill="#111"/><circle cx="25" cy="30" r="1" fill="#fff"/></svg>`;
}

/* ---------- PREVISIÓN ---------- */
function fillSelects() {
  const spots = [...D.spots].sort((a, b) => comRank(a.comunidad) - comRank(b.comunidad) || a.comunidad.localeCompare(b.comunidad) || a.nombre.localeCompare(b.nombre));
  const byCom = {}; spots.forEach(s => (byCom[s.comunidad] ||= []).push(s));
  const spotOpts = Object.entries(byCom).map(([c, l]) => `<optgroup label="${esc(c)}">${l.map(s => `<option value="${esc(s.id)}">${esc(s.nombre)} · ${esc(s.tipo_agua === 'vedado' ? 'vedado' : TIPO[s.tipo] || s.tipo)}</option>`).join('')}</optgroup>`).join('');
  $('#q-spot').innerHTML = spotOpts; $('#d-spot').innerHTML = spotOpts;
  const all = [...D.species].sort((a, b) => a.nombre.localeCompare(b.nombre)).map(s => `<option value="${esc(s.id)}">${esc(s.nombre)}</option>`).join('');
  $('#d-sp').innerHTML = all;
}
function fillSpecies() {
  const spot = SPOT[st.spot], here = spot.especies.filter(id => SP[id]);
  const other = D.species.filter(s => !here.includes(s.id) && (isFresh(spot) ? s.tipo !== 'mar' : s.tipo !== 'rio' && s.tipo !== 'embalse'));
  $('#q-sp').innerHTML = `<optgroup label="Típicas de este lugar">${here.map(id => `<option value="${id}">${esc(SP[id].nombre)}</option>`).join('')}</optgroup><optgroup label="Otras del mismo medio">${other.map(s => `<option value="${s.id}">${esc(s.nombre)}</option>`).join('')}</optgroup>`;
  if (![...here, ...other.map(s => s.id)].includes(st.sp)) st.sp = here[0] || other[0].id;
  $('#q-sp').value = st.sp;
}
const segs = {
  presion: [['bajando', 'Bajando (llega frente)'], ['estable', 'Estable'], ['subiendo', 'Subiendo'], ['post-frente', 'Tras el frente']],
  lluvia: [['no', 'Sin lluvia'], ['ligera', 'Ligera'], ['fuerte', 'Fuerte']],
  agua: [['clara', 'Clara'], ['tomada', 'Tomada'], ['turbia', 'Muy turbia']]
};
const heat = v => v >= 70 ? '#ff6a2b' : v >= 55 ? '#ffc24a' : v >= 40 ? '#3cc6b8' : v >= 25 ? '#1f7d86' : '#164552';
function renderSegs() {
  for (const [k, opts] of Object.entries(segs)) $('#c-' + k).innerHTML = opts.map(([v, l]) => `<button type="button" data-k="${k}" data-v="${v}" aria-pressed="${st.cond[k] === v}">${l}</button>`).join('');
  $('#c-viento').value = st.cond.viento; $('#c-viento-v').textContent = st.cond.viento + ' km/h';
  $('#c-nubes').value = st.cond.nubes; $('#c-nubes-v').textContent = st.cond.nubes + ' %';
  $('#c-costa').checked = st.cond.costa;
  $('#c-costa').closest('label').style.display = isFresh(SPOT[st.spot]) ? 'none' : 'flex';
  $('#c-mode').innerHTML = [['real', 'Datos reales'], ['manual', 'Manual']].map(([v, l]) => `<button type="button" data-mode="${v}" aria-pressed="${st.mode === v}">${l}</button>`).join('');
  $('#c-manual').style.display = st.mode === 'manual' ? 'grid' : 'none';
}
let F = null, hover = null;
function renderHoy() {
  const day = parseYmd(st.date), spot = SPOT[st.spot], sp = SP[st.sp];
  if (st.temp == null) $('#q-temp').value = sstFor(spot, day);
  F = forecast(st.spot, st.sp, day, st.cond, st.temp);
  $('#h-title').textContent = sp.nombre.split(' (')[0] + ' en ' + spot.nombre;
  $('#o-score').textContent = F.dayScore;
  $('#o-verdict').textContent = verdict(F.dayScore);
  { renderAnswer(); renderPick();
    const ph = spotPhoto(spot), el = $('#h-photo');
    el.style.backgroundImage = ph ? `url('${ph.file}')` : ''; el.classList.toggle('on', !!ph);
    const cr = $('#h-credit'); cr.textContent = ph ? (ph.own ? '' : 'Foto de la especie. ') + credit(ph) : ''; if (ph) cr.href = ph.url; else cr.removeAttribute('href');
    $('#h-fav').setAttribute('aria-pressed', favs.includes(spot.id));
    const hrs = []; for (let k = 0; k < 24; k++) hrs.push(Math.max(...F.pts.slice(k * 4, k * 4 + 4).map(p => p.v)));
    const bk = hrs.indexOf(Math.max(...hrs));
    $('#o-strip').innerHTML = hrs.map((v, k) => `<span class="${k === bk ? 'best' : ''}" style="background:${heat(v)}" title="${pad(k)}:00 · ${Math.round(v)}"></span>`).join('');
  }
  const isToday = st.date === ymd(today());
  const now = new Date(), ni = Math.round(((now - day) / 9e5));
  const best = F.wins[0];
  $('#o-now').textContent = isFresh(spot) ? 'Solo contamos el horario de pesca habitual en ríos y embalses: de 1 hora antes del amanecer a 1 hora después del anochecer.' : '';
  const ev = F.ev, ill = F.ill;
  const tideTxt = F.port && F.port.range > .5 ? ` · Coeficiente ${F.realTide ? '' : 'aprox. '}${F.pts[48].tide.coef}` : F.port ? ' · Marea casi nula en el Mediterráneo' : '';
  $('#o-astro').textContent = `Sol ${hm(ev.sunrise)}–${hm(ev.sunset)} · ${phaseName(ill.phase)} ${Math.round(ill.fraction * 100)} % · Agua ${F.wt} °C${tideTxt}${F.season < 1 ? (F.season < .8 ? ' · Especie protegida o sin temporada' : ' · Fuera de su mejor temporada') : ''}`;
  $('#o-wins').innerHTML = F.wins.map((w, i) => `<div class="win${i ? '' : ' top'}"><b>${hm(w.a)}–${hm(new Date(+w.b + 9e5))}</b>${i ? 'Ventana ' + (i + 1) : 'Mejor ventana'} · pico ${w.v} a las ${hm(w.peak)}</div>`).join('');
  renderLive(isToday && ni >= 0 && ni <= 96 ? ni : best ? best.i : 48); drawChart(); renderWhy(isToday && ni >= 0 && ni <= 96 ? ni : best ? best.i : 48); renderLures(); renderWeek();
}
/* ---------- la respuesta: hora, cuenta atrás, alternativas, recordatorio y compartir ---------- */
const short = id => SP[id].nombre.split(' (')[0];
const DIAL = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
// próxima buena ventana: la de hoy si queda alguna; si no, la de mañana
function nextWin() {
  const day = parseYmd(st.date), isT = st.date === ymd(today());
  if (!F.wins.length) return null;
  if (!isT) return { w: F.wins[0], day };
  const w = F.wins.filter(x => +x.b + 9e5 > Date.now() && x.v >= F.wins[0].v - 15).sort((a, b) => b.v - a.v)[0];
  if (w) return { w, day };
  const d = addDays(day, 1), f = forecast(st.spot, st.sp, d, st.cond, null);
  return f.wins[0] ? { w: f.wins[0], day: d, tomorrow: true } : null;
}
let NW = null;
function countdown() {
  if (!NW) return '';
  const end = +NW.w.b + 9e5, m = Math.round((NW.w.peak - Date.now()) / 6e4);
  if (Date.now() >= +NW.w.a && Date.now() < end) return 'Es ahora, hasta las ' + hm(new Date(end));
  if (m < 0 || m > 1440) return '';
  return 'Faltan ' + (m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : '') : m + ' min');
}
setInterval(() => { $('#o-count').textContent = countdown(); }, 3e4);
function renderAnswer() {
  const spot = F.spot, n = short(st.sp).toLowerCase(), v = F.dayScore, isT = st.date === ymd(today()), closed = spot.tipo_agua === 'vedado';
  const veda = !closed && inVeda(st.sp, parseYmd(st.date)) && isFresh(spot); NW = closed || veda ? null : nextWin();
  $('#o-when').textContent = closed ? 'Prohibido pescar' : veda ? 'Especie en veda' : !NW ? 'Mejor hora' : NW.tomorrow ? 'Mejor hora mañana' : isT ? 'Mejor hora hoy' : 'Mejor hora el ' + DIAL[NW.day.getDay()] + ' ' + NW.day.getDate();
  $('#o-time').textContent = closed ? 'Vedado' : veda ? 'Veda' : NW ? hm(NW.w.peak) : '–';
  $('#o-count').textContent = countdown();
  $('#o-plain').textContent = closed ? 'Elige otro lugar: aquí no se puede pescar.' : veda ? 'La trucha común no se pesca de noviembre a febrero: se reproduce en estos meses. Vuelve a partir de marzo y, mientras tanto, prueba con otra especie.' : v >= 60 ? `Gran día para pescar ${n}. Prepara la caña.` : v >= 40 ? `Buen plan para pescar ${n} si vas a esa hora.` : v >= 25 ? `Día tranquilo para pescar ${n}. Ve a esa hora y ten paciencia.` : `Día difícil para pescar ${n}.`;
  const out = [];
  if (isT) {
    const b = bestToday(prefs?.length ? prefs : DEF_PREFS);
    if (b && (veda || closed || b.f.dayScore > v + 4)) out.push(`<button type="button" data-go="${esc(b.p.id)}" data-gosp="${b.id}"><small>Hoy tienes más opciones con</small><strong>${esc(short(b.id))} en ${esc(b.p.nombre)}</strong><b>${b.f.dayScore}</b></button>`);
  }
  $('#wk-sub').textContent = '';
  if (veda) $('#wk-sub').textContent = 'La trucha común está en veda. Consulta la fecha de apertura en Cotos y normas.';
  else if (!closed) {
    let top = null;
    for (let k = 0; k < 7; k++) { const d = addDays(today(), k), s = forecast(st.spot, st.sp, d, st.cond, null).dayScore; if (!top || s > top.s) top = { d, s }; }
    const name = DIAL[top.d.getDay()];
    $('#wk-sub').textContent = ymd(top.d) === ymd(today()) ? 'Hoy es el mejor día de la semana en este sitio.' : `Resérvate el ${name}: es el mejor día de la semana en este sitio.`;
    if (top.s > v + 2 && ymd(top.d) !== st.date) out.push(`<button type="button" data-day="${ymd(top.d)}"><small>El mejor día de la semana aquí</small><strong>${name[0].toUpperCase() + name.slice(1)} ${top.d.getDate()}</strong><b>${top.s}</b></button>`);
  }
  $('#o-better').innerHTML = out.join('');
  $('#h-cal').hidden = !NW;
}
// trucha común: de noviembre a febrero está en veda en las tres comunidades, así que no se recomienda
const inVeda = (id, d) => id === 'trucha_comun' && [10, 11, 0, 1].includes(d.getMonth());
function bestToday(want) {
  const t0 = today(); let best = null; want = want.length > 1 ? want.filter(id => !inVeda(id, t0)) : want;
  for (const free of [true, false]) {   // primero sitios que no necesitan permiso de coto
    for (const p of D.spots) {
      if (!p.area || p.tipo_agua === 'vedado' || (free && p.tipo_agua === 'coto')) continue;
      for (const id of p.especies) { if (!want.includes(id)) continue; const f = forecast(p.id, id, t0, st.cond, null); const val = f.dayScore - (p.area === 'madrid' ? 0 : 6); if (!best || val > best.val) best = { p, id, f, val }; }   // lejos de Madrid solo si compensa el viaje
    }
    if (best) return best;
  }
  return best;
}
function setPlace(id, sp) { st.spot = id; if (sp) st.sp = sp; st.temp = null; $('#q-spot').value = id; fillSpecies(); renderSegs(); }
function renderPick() {
  const box = $('#h-sps'), ids = [...new Set([...(prefs || []), ...ONB])].filter(id => SP[id]);
  if (!ids.includes(st.sp)) ids.unshift(st.sp);
  if (box.dataset.k !== ids.join()) {
    box.dataset.k = ids.join();
    box.innerHTML = ids.map(id => `<button type="button" class="chip" data-hsp="${id}"><i style="${bgMini(spPhoto(id))}"></i>${esc(short(id))}</button>`).join('') + '<a class="chip more" href="#especies">Ver todas</a>';
  }
  box.querySelectorAll('[data-hsp]').forEach(b => b.setAttribute('aria-pressed', b.dataset.hsp === st.sp));
  const on = box.querySelector('[aria-pressed=true]'), l = on.offsetLeft - box.offsetLeft, pad = 24;   // que la especie elegida quede a la vista
  if (l - pad < box.scrollLeft || l + on.offsetWidth + pad > box.scrollLeft + box.clientWidth) box.scrollLeft = l - pad;
}
$('#h-sps').addEventListener('click', e => {
  const b = e.target.closest('[data-hsp]'); if (!b) return;
  const id = b.dataset.hsp, t = bestToday([id]), p = t?.p || D.spots.find(x => x.tipo_agua !== 'vedado' && x.especies.includes(id));
  touched = true; st.date = ymd(today()); $('#q-date').value = st.date;
  setPlace(p ? p.id : st.spot, id); save(); renderHoy();
});
$('#o-better').addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) { goSpot(g.dataset.go, g.dataset.gosp); return; }
  const d = e.target.closest('[data-day]'); if (d) { st.date = d.dataset.day; $('#q-date').value = st.date; st.temp = null; renderHoy(); }
});
const shareUrl = () => 'https://mareaypique.com/?' + new URLSearchParams({ sitio: st.spot, especie: st.sp });
let calUrl = null;
$('#h-cal').addEventListener('click', () => {
  if (!NW) return;
  const z = d => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, ''), end = new Date(+NW.w.b + 9e5), a = z(NW.w.a), b = z(end), place = F.spot.nombre;
  const t = `Pescar ${short(st.sp).toLowerCase()} en ${place}`, info = `Mejor momento hacia las ${hm(NW.w.peak)}. Mira la previsión antes de salir: ${shareUrl()}`;
  $('#cal-x').textContent = `${t}, ${DIAL[NW.day.getDay()]} ${NW.day.getDate()} de ${hm(NW.w.a)} a ${hm(end)}.`;
  $('#cal-g').href = 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: t, dates: a + '/' + b, details: info, location: place });
  $('#cal-o').href = 'https://outlook.live.com/calendar/0/deeplink/compose?' + new URLSearchParams({ path: '/calendar/action/compose', rru: 'addevent', subject: t, startdt: new Date(NW.w.a).toISOString(), enddt: end.toISOString(), body: info, location: place });
  const q = s => s.replace(/[\\;,]/g, '\\$&');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Marea y Pique//ES', 'BEGIN:VEVENT', 'UID:' + Date.now() + '@mareaypique.com', 'DTSTAMP:' + z(Date.now()), 'DTSTART:' + a, 'DTEND:' + b, 'SUMMARY:' + q(t), 'DESCRIPTION:' + q(info), 'LOCATION:' + q(place), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + q(t), 'TRIGGER:-PT2H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  if (calUrl) URL.revokeObjectURL(calUrl);
  calUrl = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); $('#cal-i').href = calUrl;
  $('#cal-m').textContent = 'Se abrirá con todo relleno. Solo tienes que pulsar Guardar.';
  $('#cal').showModal();
});
$('#cal-i').addEventListener('click', () => { $('#cal-m').textContent = 'Se ha descargado el archivo pesca.ics. Ábrelo para añadirlo a tu calendario: te avisará 2 horas antes.'; });
$('#cal').addEventListener('click', e => { if (e.target.id === 'cal' || e.target.id === 'cal-c') $('#cal').close(); });
$('#h-share').addEventListener('click', async () => {
  const when = !NW ? '' : (NW.tomorrow ? 'mañana' : st.date === ymd(today()) ? 'hoy' : 'el ' + DIAL[NW.day.getDay()]) + ' hacia las ' + hm(NW.w.peak) + '. ';
  const text = `${short(st.sp)} en ${F.spot.nombre}, ${when}¿Te vienes a pescar?`;
  if (navigator.share) { try { await navigator.share({ title: 'Marea y Pique', text, url: shareUrl() }); } catch { } return; }
  try { await navigator.clipboard.writeText(text + ' ' + shareUrl()); $('#h-msg').textContent = 'Mensaje copiado. Pégalo donde quieras.'; } catch { $('#h-msg').textContent = shareUrl(); }
});
$('#h-log').addEventListener('click', () => {
  $('#d-sp').value = st.sp; $('#d-spot').value = st.spot; $('#d-date').value = ymd(today()); $('#d-hora').value = hm(new Date());
  location.hash = 'diario';
  setTimeout(() => { $('#d-form').scrollIntoView({ block: 'start' }); $('#d-kg').focus({ preventScroll: true }); }, 80);
});
// instalar en el móvil (solo aparece si el navegador lo permite)
let inst = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); inst = e; $('#f-install').hidden = false; });
$('#f-install').addEventListener('click', async () => { if (!inst) return; inst.prompt(); await inst.userChoice; inst = null; $('#f-install').hidden = true; });

const svgEl = $('#chart');
function drawChart() {
  if (!F) return;
  const W = svgEl.clientWidth || 600, H = svgEl.clientHeight || 300, l = 34, r = F.port && F.port.range > .5 ? 34 : 10, t = 14, b = 28;
  const X = i => l + (W - l - r) * i / 96, Y = v => t + (H - t - b) * (1 - v / 100);
  const day = parseYmd(st.date), ix = d => d ? (d - day) / 9e5 : null;
  let s = `<defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc24a" stop-opacity=".75"/><stop offset="1" stop-color="#ffc24a" stop-opacity=".04"/></linearGradient></defs>`;
  const ev = F.ev, sr = ix(ev.sunrise), ss = ix(ev.sunset);
  if (sr != null) s += `<rect x="${X(0)}" y="${t}" width="${X(sr) - X(0)}" height="${H - t - b}" fill="#ffffff10"/>`;
  if (ss != null) s += `<rect x="${X(ss)}" y="${t}" width="${X(96) - X(ss)}" height="${H - t - b}" fill="#ffffff10"/>`;
  for (const [k, w, lab] of [['transit', 4, 'Mayor'], ['under', 4, 'Mayor'], ['moonrise', 2, 'Menor'], ['moonset', 2, 'Menor']]) {
    const c = ix(ev[k]); if (c == null) continue;
    s += `<rect x="${X(Math.max(0, c - w))}" y="${t}" width="${X(Math.min(96, c + w)) - X(Math.max(0, c - w))}" height="${H - t - b}" fill="#ff6a2b" opacity="${w > 2 ? .16 : .1}"/><text x="${X(c)}" y="${t + 12}" fill="#ffb28f" font-size="11" text-anchor="middle">${lab}</text>`;
  }
  for (const g of [25, 50, 75]) s += `<line x1="${l}" x2="${W - r}" y1="${Y(g)}" y2="${Y(g)}" stroke="#ffffff1f"/><text x="${l - 6}" y="${Y(g) + 4}" fill="#8fb4ba" font-size="11" text-anchor="end">${g}</text>`;
  for (let h = 0; h <= 24; h += 3) s += `<text x="${X(h * 4)}" y="${H - 8}" fill="#8fb4ba" font-size="11" text-anchor="middle">${pad(h)}h</text>`;
  if (F.port && F.port.range > .5) {
    const A = F.realTide ? Math.max(.3, ...F.pts.map(p => Math.abs(p.tide.h))) * 1.08 : F.port.range / 2 * 1.05, TY = h => t + (H - t - b) * (0.5 - h / (2 * A)) ;
    s += `<path d="${F.pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + TY(p.tide.h).toFixed(1)).join('')}" stroke="#3cc6b8" stroke-width="2" fill="none" stroke-dasharray="5 4"/>`;
    s += `<text x="${W - r + 4}" y="${t + 10}" fill="#3cc6b8" font-size="11">plea</text><text x="${W - r + 4}" y="${H - b - 2}" fill="#3cc6b8" font-size="11">baja</text>`;
  }
  const line = F.pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join('');
  s += `<path d="${line}L${X(96)} ${Y(0)}L${X(0)} ${Y(0)}z" fill="url(#ga)"/><path d="${line}" stroke="#ffc24a" stroke-width="3" fill="none" stroke-linejoin="round"/>`;
  for (const w of F.wins.slice(0, 1)) s += `<circle cx="${X(w.i)}" cy="${Y(w.v)}" r="6" fill="#ff6a2b" stroke="#08303d" stroke-width="2"/><text x="${Math.min(W - r - 30, Math.max(l + 30, X(w.i)))}" y="${Math.max(t + 26, Y(w.v) - 12)}" fill="#ffffff" font-size="13" font-weight="700" text-anchor="middle">${w.v}</text>`;
  if (sr != null) s += `<text x="${X(sr)}" y="${H - b - 6}" fill="#ffc24a" font-size="11" text-anchor="middle">☀ ${hm(ev.sunrise)}</text>`;
  if (ss != null) s += `<text x="${X(ss)}" y="${H - b - 6}" fill="#ffc24a" font-size="11" text-anchor="middle">☾ ${hm(ev.sunset)}</text>`;
  if (st.date === ymd(today())) { const n = (Date.now() - day) / 9e5; s += `<line x1="${X(n)}" x2="${X(n)}" y1="${t}" y2="${H - b}" stroke="#fff" stroke-width="1.5" stroke-dasharray="2 3"/><text x="${X(n)}" y="${H - b + 0}" dy="-18" fill="#fff" font-size="11" text-anchor="middle">ahora</text>`; }
  if (hover != null) s += `<line x1="${X(hover)}" x2="${X(hover)}" y1="${t}" y2="${H - b}" stroke="#ffffff88"/><circle cx="${X(hover)}" cy="${Y(F.pts[hover].v)}" r="5" fill="#fff"/>`;
  svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`); svgEl.innerHTML = s;
  svgEl._geom = { l, r, W };
}
function pick(e) {
  const g = svgEl._geom; if (!g) return null; const rc = svgEl.getBoundingClientRect();
  return Math.max(0, Math.min(96, Math.round((e.clientX - rc.left - g.l) / (g.W - g.l - g.r) * 96)));
}
svgEl.addEventListener('pointermove', e => {
  const i = pick(e); if (i == null) return; hover = i; drawChart(); renderWhy(i); renderLive(i);
  const p = F.pts[i], tip = $('#tip'), box = svgEl.parentElement.getBoundingClientRect();
  tip.innerHTML = `<b>${hm(p.t)} · índice ${Math.round(p.v)}</b><br>${verdict(p.v)}${p.tide && F.port.range > .5 ? `<br>Marea ${p.tide.h >= 0 ? '+' : ''}${p.tide.h.toFixed(1)} m, ${p.tide.rate > 0 ? 'subiendo' : 'bajando'}` : ''}`;
  tip.style.display = 'block';
  const x = e.clientX - box.left; tip.style.left = Math.min(box.width - 200, Math.max(6, x + 12)) + 'px'; tip.style.top = '18px';
});
svgEl.addEventListener('keydown', e => {
  if (!F || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return; e.preventDefault();
  const cur = hover ?? (F.wins[0]?.i ?? 48);
  hover = e.key === 'Home' ? 0 : e.key === 'End' ? 96 : Math.max(0, Math.min(96, cur + (e.key === 'ArrowRight' ? 4 : -4)));
  drawChart(); renderWhy(hover); renderLive(hover); renderLures();
});
svgEl.addEventListener('blur', () => { hover = null; drawChart(); });
svgEl.addEventListener('pointerleave', () => { hover = null; $('#tip').style.display = 'none'; drawChart(); });
const RUMBO = d => ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(((d % 360) + 360) % 360 / 45) % 8];
const PRES = { bajando: 'bajando (llega un frente)', estable: 'estable', subiendo: 'subiendo', 'post-frente': 'subiendo tras el frente' };
function renderLive(i) {
  const el = $('#c-live');
  if (st.mode !== 'real') { el.textContent = ''; return; }
  if (!LIVE) return;
  const p = F.pts[i], x = p.live;
  if (!x) { el.innerHTML = '<p class="mut" style="margin:0">No hay previsión real para este día (solo cubre hoy y los próximos 7 días). Se usan los valores manuales.</p>'; return; }
  const c = p.cond, rows = [['Presión', Math.round(x.p) + ' hPa, ' + PRES[c.presion] + ' (' + (x.trend >= 0 ? '+' : '') + x.trend.toFixed(1) + ' en 3 h)'], ['Viento', Math.round(x.ws) + ' km/h del ' + RUMBO(x.wd)], ['Nubes', Math.round(x.cc) + ' %'], ['Lluvia', x.pr.toFixed(1) + ' mm/h · ' + Math.round(x.rain48) + ' mm en 48 h'], ['Agua', c.agua === 'clara' ? 'clara' : c.agua === 'tomada' ? 'tomada' : 'muy turbia']];
  if (x.wh != null) rows.push(['Oleaje', x.wh.toFixed(1) + ' m' + (c.costa ? ' · buena espuma' : x.wh > 2.5 ? ' · mar grande' : '')]);
  if (x.sst != null) rows.push(['Temp. del mar', x.sst.toFixed(1) + ' °C']);
  if (p.tide?.real) rows.push(['Marea', (p.tide.h >= 0 ? '+' : '') + p.tide.h.toFixed(2) + ' m, ' + (p.tide.rate > 0 ? 'subiendo' : 'bajando')]);
  el.innerHTML = `<p style="margin:0 0 6px;font-weight:700">A las ${hm(p.t)}</p><table><tbody>${rows.map(([a, b]) => `<tr><th style="width:38%">${a}</th><td>${esc(b)}</td></tr>`).join('')}</tbody></table><p class="mut" style="font-size:13px;margin:8px 0 0">Fuente: ${esc(liveSrc)}. Pasa el dedo o el ratón por la gráfica para ver otra hora.</p>`;
}
const roChart = new ResizeObserver(() => drawChart()); roChart.observe(svgEl);

function renderWhy(i) {
  const p = F.pts[i], pr = F.sp.prof;
  $('#w-hour').textContent = `A las ${hm(p.t)}: índice ${Math.round(p.v)}. Puntos que suma o resta cada factor.`;
  const rows = [
    ['Luz y hora', p.parts.luz, pr.luz + pr.noche],
    ['Marea', p.parts.marea, pr.marea || 1],
    ['Solunar', p.parts.solunar, pr.solunar * 1.5],
    ['Fase lunar', p.parts.luna, 10],
    ['Temperatura agua', (p.parts.temp - .5) * 20, 10],
    ['Meteo (multiplica)', (p.mult - 1) * 50, 15],
    ['Temporada', (F.season - 1) * 60, 18]
  ].filter(r => !(r[0] === 'Marea' && !F.port));
  $('#w-f').innerHTML = rows.map(([n, v, max]) => { const w = Math.min(100, Math.abs(v) / max * 100); return `<div class="f"><span>${n}</span><span class="t"><span class="${v < 0 ? 'neg' : ''}" style="width:${w.toFixed(0)}%"></span></span><span style="text-align:right;font-variant-numeric:tabular-nums">${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(0)}</span></div>`; }).join('');
}
function lightAt(t) {
  const alt = E.sunAlt(t, F.spot.lat, F.spot.lon);
  return alt < -6 ? 'noche' : alt < 10 ? 'alba' : st.cond.nubes > 60 ? 'nublado' : 'sol';
}
function rankLures(sp, luz, agua) {
  const K = { alba: /amanec|alba|primeras|atardec|crep|poca luz|baja luz|ocaso/, noche: /noche|nocturn|oscur/, sol: /sol|d[ií]a|luz|claro|caz|superficie/, nublado: /nublad|cubierto|gris/ };
  const W = { clara: /clara|cristal|natural/, tomada: /tomad|turbi|espuma|movid|corriente/, turbia: /turbi|sucia|crecida|ruido|vibra/ };
  return (sp.senuelos || []).map(l => {
    const txt = (l.cuando + ' ' + l.tipo + ' ' + l.color).toLowerCase(); let sc = 1, why = [];
    if (K[luz].test(txt)) { sc += 2; why.push('encaja con la luz'); }
    if (W[agua].test(txt)) { sc += 1.5; why.push('encaja con el agua'); }
    const cols = (l.color || '').toLowerCase();
    if ((agua !== 'clara' || luz === 'noche' || luz === 'alba') && /chartreuse|blanc|negr|fluor|naranja|firetiger|perla|lumin/.test(cols)) { sc += 1; why.push('color de contraste'); }
    if (agua === 'clara' && luz === 'sol' && /natural|sardin|anchoa|plat|ghost|ayu|verde/.test(cols)) { sc += 1; why.push('color natural'); }
    return { l, sc, why };
  }).sort((a, b) => b.sc - a.sc);
}
/* ---------- TIENDA ---------- */
const SHOP = window.SHOP || { tag: '', dominio: 'https://www.amazon.es', productos: {} };
const shopTag = /^[\w-]+$/.test(SHOP.tag || '') ? SHOP.tag : '';
const shopItem = model => { const v = (SHOP.productos || {})[model]; return typeof v === 'string' ? { asin: v } : v || {}; };
function shopUrl(q, model) {
  const { asin } = shopItem(model), p = new URLSearchParams();
  if (!asin) p.set('k', q);
  if (shopTag) p.set('tag', shopTag);
  const qs = p.toString();
  return SHOP.dominio + (asin ? '/dp/' + encodeURIComponent(asin) : '/s') + (qs ? '?' + qs : '');
}
const shopAttrs = (q, model) => 'href="' + esc(shopUrl(q, model)) + '" target="_blank" rel="sponsored nofollow noopener"';
const cap = t => t ? t[0].toUpperCase() + t.slice(1) : '';
// Clase de señuelo: decide la foto y las palabras que se buscan en Amazon.
const KINDS = {
  minnow: 'señuelo pesca', minnow_mini: 'señuelo pesca', swimbait: 'señuelo lucio', superficie: 'señuelo superficie', popper: 'señuelo popper pesca', vinilo: 'vinilo pesca', vinilo_mini: 'vinilo pesca', vinilo_grande: 'vinilo siluro', cabeza: 'vinilo pesca', texas: 'vinilo pesca', gusano: 'vinilo pesca', criatura: 'vinilo pesca', jig: 'jig pesca', jig_pesado: 'jig pesca', cucharilla: 'cucharilla pesca', cuchara: 'cuchara pesca', crankbait: 'crankbait', spinnerbait: 'spinnerbait', egi: 'jibionera calamar', mosca: 'mosca pesca', sabiki: 'sabiki pesca'
};
const KIND_RX = [
  [/x-rap/, 'minnow'], [/senko/, 'gusano'], [/brush hog/, 'criatura'], [/countdown/, 'minnow_mini'], [/kastmaster|spoon/, 'cuchara'], [/mepps/, 'cucharilla'], [/popper|pop orca/, 'popper'], [/cebo vinilo/, 'vinilo'], [/^rapala$/, 'minnow_mini']
];
const TYPE_RX = [
  [/mosca|ninfa/, 'mosca'], [/egi|potera|jibion/, 'egi'], [/pluma|sabiki/, 'sabiki'], [/spinnerbait/, 'spinnerbait'], [/crank/, 'crankbait'], [/texas/, 'texas'], [/swimbait/, 'swimbait'], [/superficie|walker/, 'superficie'], [/vinilo grande/, 'vinilo_grande'], [/vinilo (peque|mini)/, 'vinilo_mini'], [/cabeza/, 'cabeza'], [/^vinilo/, 'vinilo'], [/minnow peq/, 'minnow_mini'], [/^cucharilla/, 'cucharilla'], [/^jig lento/, 'jig'], [/^jig/, 'jig_pesado'], [/popper/, 'popper'], [/minnow|jerk/, 'minnow'], [/cuchara/, 'cuchara']
];
const kindOf = (l, m) => (KIND_RX.find(([rx]) => rx.test((m || '').toLowerCase())) || TYPE_RX.find(([rx]) => rx.test((l.tipo || '').toLowerCase())) || [0, 'minnow'])[1];
const modelsOf = l => (l.modelo_ejemplo || l.tipo).split(',').map(m => m.trim()).filter(Boolean);
const prodName = (kind, m) => kind === 'mosca' ? 'Mosca de ' + m : cap(m);
const luImg = (l, m, kind, cls, w, hh) => {
  const f = shopItem(m).foto || PH['lu-' + kind]?.file;
  return f ? '<img class="' + cls + '" src="' + esc(f) + '" alt="' + esc(cap(l.tipo)) + '" width="' + w + '" height="' + hh + '" loading="lazy" decoding="async">' : '<span class="' + cls + ' draw">' + lureSvg(l) + '</span>';
};
const shopNote = () => shopTag ? '<p class="mut shopnote">Enlaces de publicidad: en calidad de Afiliado de Amazon, obtengo ingresos por las compras adscritas que cumplen los requisitos aplicables.</p>' : '';
$('#f-shop').innerHTML = shopNote();
const OUT = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h5v5M19 5l-8 8M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4"/></svg>';
const CTA = (q, m, text, cls = 'btn buy') => '<a class="' + cls + '" ' + shopAttrs(q, m) + ' aria-label="' + esc(text + ': ' + (m || q)) + ' (se abre en otra pestaña)"><span>' + esc(text) + (shopTag ? ' <small>(publicidad)</small>' : '') + '</span>' + OUT + '</a>';
function lureRow(x, top) {
  const l = x.l, ms = modelsOf(l), k0 = kindOf(l, ms[0]);
  return '<div class="lure">' + luImg(l, ms[0], k0, 'lthumb', 96, 96) + '<div><b>' + esc(cap(l.tipo)) + '</b>' + (top ? ' <span class="pill best">Primera opción</span>' : '') +
    '<div class="mut" style="font-size:14px">' + esc(cap(l.color)) + '. ' + esc(l.peso_tamano) + '</div><div class="buys">' + ms.map(m => { const k = kindOf(l, m); return CTA(m + ' ' + KINDS[k], m, prodName(k, m), 'buy mini'); }).join('') + '</div></div></div>';
}
function prodCard({ l, m, kind, why }, top) {
  return '<article class="prod' + (top ? ' top' : '') + '"><div class="pimg">' + luImg(l, m, kind, 'pi', 720, 480) + (top ? '<span class="pill best">Recomendado</span>' : '') + '</div><div class="pb"><div><h3 translate="no">' + esc(prodName(kind, m)) + '</h3><p class="mut">' + esc(cap(l.tipo)) + '</p></div>' +
    '<dl><dt>Color</dt><dd>' + esc(cap(l.color)) + '</dd><dt>Medida</dt><dd>' + esc(l.peso_tamano) + '</dd>' + (l.cuando ? '<dt>Cuándo</dt><dd>' + esc(cap(l.cuando)) + '</dd>' : '') + '</dl>' +
    (top && why.length ? '<p class="why">Lo ponemos primero porque ' + esc(why.join(' y ')) + '.</p>' : '') + CTA(m + ' ' + KINDS[kind], m, 'Ver precio en Amazon') + '</div></article>';
}
function renderLures() {
  const sp = F.sp, i = hover ?? (F.wins[0]?.i ?? 48), t = F.pts[i].t, luz = lightAt(t), agua = st.cond.agua;
  const isToday = st.date === ymd(today());
  $('#r-title').textContent = isToday ? 'Qué poner hoy' : 'Qué poner ese día';
  const L = rankLures(sp, luz, agua);
  $('#r-lures').innerHTML = (L.length ? L.slice(0, 3).map((x, k) => lureRow(x, k === 0)).join('') + shopNote() : '<p class="mut">Para esta especie se pesca sobre todo con cebo natural.</p>') +
    (sp.cebos_naturales?.length ? `<p style="font-size:14px;margin:.8em 0 0"><b>Cebo natural:</b> ${sp.cebos_naturales.map(esc).join(', ')}</p>` : '');
  $('#r-shop').innerHTML = !(sp.senuelos?.length || sp.cebos_naturales?.length) ? '' : '<a class="btn ghost" href="#senuelos" data-shop="' + esc(sp.id) + '">Ver la tienda para ' + esc(sp.nombre.split(' (')[0].toLowerCase()) + '</a>';
  const inv = ['black_bass', 'lucio', 'lucioperca', 'carpa', 'alburno', 'trucha_arcoiris', 'carpin', 'cangrejo_rojo', 'siluro'].includes(sp.id);
  const legal = F.spot.comunidad === 'Comunidad de Madrid' && inv ? '<p class="warn" style="margin:.6em 0">En la Comunidad de Madrid es especie exótica invasora: se puede pescar sin cupo ni talla, pero <b>no se puede devolver al agua</b>.</p>' : F.spot.tipo_agua === 'vedado' ? '<p class="warn" style="margin:.6em 0"><b>Este lugar está vedado:</b> no se puede pescar.</p>' : '';
  $('#r-tips').innerHTML = legal + `<p class="mut" style="font-size:14px;margin:.6em 0 .3em">Pensado para la mejor ventana (${luz === 'alba' ? 'luz de amanecer o atardecer' : luz === 'noche' ? 'de noche' : luz === 'nublado' ? 'día cubierto' : 'pleno sol'}, agua ${agua}).</p><ul style="margin:0;padding-left:1.1em;font-size:15px">${(sp.consejos || []).filter(c => !(F.spot.comunidad === 'Comunidad de Madrid' && inv && /suelta|solt|devol|freza/i.test(c))).slice(0, 3).map(c => `<li>${esc(c)}</li>`).join('')}</ul>`;
}
function renderWeek() {
  const base = today(), days = [];
  for (let k = 0; k < 7; k++) { const d = new Date(base); d.setDate(d.getDate() + k); days.push({ d, f: forecast(st.spot, st.sp, d, st.cond, null) }); }
  const mx = Math.max(...days.map(x => x.f.dayScore));
  $('#wk-title').textContent = `Esta semana para ${short(st.sp).toLowerCase()}`;
  $('#o-week').innerHTML = days.map(({ d, f }) => `<button class="day${f.dayScore === mx ? ' best' : ''}" type="button" data-d="${ymd(d)}" aria-pressed="${ymd(d) === st.date}"><small>${DIA[d.getDay()]} ${d.getDate()}</small><span class="bar"><span style="height:${f.dayScore}%"></span></span><b style="font-size:20px">${f.dayScore}</b><small>${hm(f.wins[0]?.peak)}</small></button>`).join('');
}
$('#o-week').addEventListener('click', e => { const b = e.target.closest('.day'); if (!b) return; st.date = b.dataset.d; $('#q-date').value = st.date; st.temp = null; renderHoy(); });
$('#q-spot').addEventListener('change', e => { touched = true; st.spot = e.target.value; st.temp = null; fillSpecies(); renderSegs(); save(); renderHoy(); });
$('#q-sp').addEventListener('change', e => { touched = true; st.sp = e.target.value; save(); renderHoy(); });
$('#q-date').addEventListener('change', e => { if (!e.target.value) return; st.date = e.target.value; st.temp = null; renderHoy(); });
$('#q-temp').addEventListener('change', e => { const v = parseFloat(e.target.value); st.temp = isNaN(v) ? null : v; renderHoy(); });
document.addEventListener('click', e => { const b = e.target.closest('.seg button[data-k]'); if (!b) return; st.cond[b.dataset.k] = b.dataset.v; save(); renderSegs(); renderHoy(); });
$('#c-viento').addEventListener('input', e => { st.cond.viento = +e.target.value; $('#c-viento-v').textContent = st.cond.viento + ' km/h'; save(); renderHoy(); });
$('#c-nubes').addEventListener('input', e => { st.cond.nubes = +e.target.value; $('#c-nubes-v').textContent = st.cond.nubes + ' %'; save(); renderHoy(); });
$('#c-costa').addEventListener('change', e => { st.cond.costa = e.target.checked; st.cond.vientoCosta = e.target.checked; save(); renderHoy(); });

/* ---------- LUGARES ---------- */
const PROJ = { x: lon => 20 + (lon + 9.6) / 14.1 * 760, y: lat => 20 + (43.9 - lat) / 8.1 * 570 };
const INSET = { x: lon => 30 + (lon + 18.3) / 5 * 220, y: lat => 530 + (29.5 - lat) / 2 * 88 };
const proj = s => s.lat < 30 ? [INSET.x(s.lon), INSET.y(s.lat)] : [PROJ.x(s.lon), PROJ.y(s.lat)];
const PT = [[-8.85, 41.87], [-8.75, 41.0], [-8.9, 40.2], [-9.5, 38.7], [-8.8, 38.4], [-8.8, 37.95], [-9.0, 37.0], [-8.0, 37.0], [-7.4, 37.18], [-7.5, 37.6], [-7.0, 38.2], [-7.25, 38.7], [-7.0, 39.1], [-7.5, 39.65], [-7.0, 39.65], [-6.95, 40.3], [-6.9, 41.0], [-6.2, 41.6], [-6.6, 41.95], [-7.4, 41.95], [-8.2, 42.1]];
const poly = (pts, P = PROJ) => 'M' + pts.map(([x, y]) => P.x(x).toFixed(1) + ' ' + P.y(y).toFixed(1)).join('L') + 'z';
let mapF = 'centro', mapSel = null;
// dos acercamientos: Madrid con las provincias de alrededor, y solo la Comunidad de Madrid
const ZOOMS = {
  centro: { h: 560, x: lon => 20 + (lon + 5.6) * 165, y: lat => 20 + (41.75 - lat) * 215 },
  madrid: { h: 640, x: lon => 400 + (lon + 3.8) * 356, y: lat => 10 + (41.2 - lat) * 465 }
};
const PNAME = [['Madrid', -3.72, 40.42], ['Toledo', -4.35, 39.68], ['Guadalajara', -2.55, 40.82], ['Segovia', -4.05, 41.17], ['Ávila', -5.0, 40.62], ['Cuenca', -2.2, 39.9], ['Soria', -2.6, 41.45], ['Valladolid', -4.95, 41.5]];
const TOWNS = [['Madrid', -3.7038, 40.4168], ['Alcalá', -3.364, 40.482], ['Aranjuez', -3.6026, 40.0311], ['Buitrago', -3.634, 40.995], ['San Martín', -4.398, 40.363], ['Villalba', -4.005, 40.635]];
const PAROUND = [['Segovia', -4.35, 41.06], ['Ávila', -4.72, 40.62], ['Toledo', -4.4, 40.02], ['Guadalajara', -3.02, 40.8], ['Cuenca', -2.9, 40.0]];
const provPath = (p, P) => p.p.map(r => { let d = ''; for (let i = 0; i < r.length; i += 2) d += (i ? 'L' : 'M') + P.x(r[i]).toFixed(1) + ' ' + P.y(r[i + 1]).toFixed(1); return d + 'z'; }).join('');
const centro = () => mapF === 'centro' || mapF === 'madrid';
const todayScores = {};
function spotScore(s) {
  if (todayScores[s.id] != null) return todayScores[s.id];
  const best = s.especies.filter(id => SP[id]).map(id => forecast(s.id, id, today(), st.cond, null).dayScore);
  return todayScores[s.id] = best.length ? Math.max(...best) : 0;
}
function mapList() {
  const m = new Date().getMonth() + 1;
  return D.spots.filter(s => (mapF === 'centro' && s.area) || (mapF === 'madrid' && s.area === 'madrid') || (mapF === 'dulceES' && isFresh(s)) || mapF === 'todos' || (mapF === 'mar' && !isFresh(s)) || (mapF === 'dulce' && isFresh(s)) || (mapF === 'temporada' && s.especies.some(id => SP[id] && inSeason(SP[id], m))));
}
function renderMap() {
  $('#m-f').innerHTML = [['centro', 'Madrid y alrededores'], ['madrid', 'Solo Comunidad de Madrid'], ['dulceES', 'Agua dulce en España'], ['mar', 'Mar'], ['todos', 'Toda España'], ['temporada', 'En temporada este mes']].map(([v, l]) => `<button type="button" data-mf="${v}" aria-pressed="${mapF === v}">${l}</button>`).join('');
  const list = mapList().sort((a, b) => (a.tipo_agua === 'vedado') - (b.tipo_agua === 'vedado') || spotScore(b) - spotScore(a));
  const Z = centro() ? ZOOMS[mapF] : null, small = innerWidth < 760, fs = small ? 25 : 15, R = small ? 10 : 6.5;
  const label = (t, x, y, o = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${o.a || 'middle'}" style="font-size:${(fs * (o.k || 1)).toFixed(0)}px;font-weight:${o.w || 700}${o.ink ? ';fill:var(--ink)' : ''}">${t}</text>`;
  $('#map').setAttribute('viewBox', `0 0 800 ${Z ? Z.h : 640}`);
  let s = '', names = '';
  if (Z) {
    s = window.PROVINCES.map(p => `<path class="prov${p.n === 'Madrid' ? ' mad' : mapF === 'madrid' ? ' dim' : ''}" d="${provPath(p, Z)}"/>`).join('');
    if (mapF === 'centro') names = PNAME.map(([n, lo, la]) => label(n, Z.x(lo), Z.y(la), { ink: n === 'Madrid' })).join('');
    else names = PAROUND.map(([n, lo, la]) => label(n, Z.x(lo), Z.y(la), { w: 600 })).join('') + TOWNS.map(([n, lo, la]) => `<circle class="city" cx="${Z.x(lo).toFixed(1)}" cy="${Z.y(la).toFixed(1)}" r="${n === 'Madrid' ? 6 : 4}"/>` + label(n, Z.x(lo) + 10, Z.y(la) + fs * .35, { a: 'start', ink: true, k: n === 'Madrid' ? 1.1 : .9 })).join('');
  } else {
    s = `<path class="prov dim" d="${poly(PT)}"/>` + window.PROVINCES.map(p => `<path class="prov${p.n === 'Madrid' ? ' mad' : ''}" d="${provPath(p, /Palmas|Tenerife/.test(p.n) ? INSET : PROJ)}"/>`).join('') + '<rect x="22" y="520" width="236" height="104" rx="10" fill="none" stroke="currentColor" opacity=".25"/>';
    names = label('Canarias', 32, 614, { a: 'start', k: .8 }) + label('Portugal', 88, 350, { w: 600 }) + label('Francia', 640, 60, { w: 600 }) + (small ? '' : label('Mar Mediterráneo', 610, 520, { w: 500 }) + label('Mar Cantábrico', 330, 36, { w: 500 }));
  }
  s += list.map(p => { const [x, y] = Z ? [Z.x(p.lon), Z.y(p.lat)] : proj(p); return `<circle class="pt${p.tipo_agua === 'vedado' ? ' ved' : isFresh(p) ? ' fresh' : ''}${mapSel === p.id ? ' on' : ''}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${mapSel === p.id ? R * 1.5 : Z ? R : R * .75}" data-spot="${esc(p.id)}" tabindex="0" role="button" aria-label="${esc(p.nombre)}"><title>${esc(p.nombre)}</title></circle>`; }).join('') + names;
  $('#map').innerHTML = s;
  $('#m-list').innerHTML = list.map(p => `<button class="spot" type="button" data-spot="${esc(p.id)}" aria-pressed="${mapSel === p.id}"><span class="thumb" style="${bgMini(spotPhoto(p))}"></span><span class="st"><span style="display:flex;justify-content:space-between;gap:8px">${favs.includes(p.id) ? '★ ' : ''}<b>${esc(p.nombre)}</b><span class="pill" title="Mejor índice hoy">${p.tipo_agua === 'vedado' ? 'vedado' : spotScore(p)}</span></span><span class="mut" style="font-size:14px">${esc(TIPO[p.tipo] || p.tipo)}${p.tipo_agua ? ' · ' + esc(AGUA[p.tipo_agua] || p.tipo_agua) : ''} · ${esc(p.municipio || p.provincia)}${p.distancia_madrid ? ' · ' + esc(p.distancia_madrid) : ''} · ${p.especies.filter(id => SP[id]).map(id => esc(SP[id].nombre.split(' (')[0])).join(', ')}</span></span></button>`).join('');
  renderSpotCard();
}
function cotoBox(p) {
  const c = COTO[p.coto]; if (!c) return '';
  const u = safeUrl(c.url_reserva) || safeUrl(D.regiones.find(r => r.comunidad === c.comunidad)?.url_reserva_cotos);
  return `<div class="card" style="background:var(--bg);margin:.6em 0"><b>${esc(c.nombre)}</b><div style="font-size:14px">${esc(c.tipo)} · ${esc(c.temporada)}${c.precio ? ' · ' + esc(c.precio) : ''}</div>${u ? `<a class="btn" style="margin-top:8px" href="${esc(u)}" rel="noopener">Reservar y pagar el permiso</a>` : '<div class="mut" style="font-size:14px">Sin enlace de reserva verificado: ' + esc(c.como_reservar || '') + '</div>'}</div>`;
}
function renderSpotCard() {
  const p = SPOT[mapSel];
  if (!p) { $('#m-card').innerHTML = `<h3>Elige un lugar</h3><p class="mut" style="margin:.4em 0 0">Pulsa un punto del mapa o uno de la lista. El número es su índice de hoy, de 0 a 100.</p>`; return; }
  const ph = spotPhoto(p);
  $('#m-card').innerHTML = `${ph ? `<div class="mapphoto" style="${bgCard(ph)}"><small>${ph.own ? '' : 'Foto de la especie · '}${esc(ph.licencia)}</small></div>` : ''}<div class="titlerow"><h3>${esc(p.nombre)}</h3><button class="btn ghost" type="button" data-fav="${esc(p.id)}">${favs.includes(p.id) ? '★ En mis sitios' : '☆ Guardar'}</button></div><div class="tags" style="margin:.5em 0"><span class="pill">${esc(TIPO[p.tipo] || p.tipo)}</span><span class="pill">${esc(p.comunidad)}</span><span class="pill">${esc(p.mejor_epoca)}</span></div><p style="margin:.3em 0">${esc(p.descripcion)}</p>${p.tipo_agua === 'vedado' ? '<p class="warn"><b>Vedado:</b> aquí no se puede pescar.</p>' : ''}<p style="margin:.3em 0;font-size:15px">${p.tipo_agua ? `<b>Tipo de agua:</b> ${esc(AGUA[p.tipo_agua] || p.tipo_agua)}<br>` : ''}${p.municipio ? `<b>Municipio:</b> ${esc(p.municipio)}${p.distancia_madrid ? ' · ' + esc(p.distancia_madrid) + ' desde Madrid' : ''}<br>` : ''}<b>Técnicas:</b> ${esc(p.tecnicas)}<br><b>Acceso:</b> ${esc(p.acceso)}<br><b>Normas:</b> ${esc(p.licencia_notas)}</p>${cotoBox(p)}${p.coord_fiabilidad && /estimad|aprox/i.test(p.coord_fiabilidad) ? '<p class="mut" style="font-size:13px;margin:0">Ubicación aproximada en el mapa.</p>' : ''}${safeUrl(p.fuente_url) ? `<p style="font-size:13px;margin:.3em 0"><a href="${esc(p.fuente_url)}" rel="noopener">Fuente oficial</a></p>` : ''}<div class="tags" style="margin:.6em 0">${p.especies.filter(id => SP[id]).map(id => `<button type="button" class="pill" style="border:0;min-height:36px" data-sp="${id}">${esc(SP[id].nombre.split(' (')[0])}</button>`).join('')}</div><button class="btn" type="button" data-go="${esc(p.id)}">Ver previsión aquí</button>`;
}
$('#v-mapa').addEventListener('click', e => {
  const f = e.target.closest('[data-mf]'); if (f) { mapF = f.dataset.mf; renderMap(); return; }
  const g = e.target.closest('[data-go]'); if (g) { goSpot(g.dataset.go); return; }
  const sb = e.target.closest('[data-sp]'); if (sb) { openSpecies(sb.dataset.sp); return; }
  const s = e.target.closest('[data-spot]'); if (s) { mapSel = s.dataset.spot; renderMap(); if (innerWidth < 900) $('#m-card').scrollIntoView({ block: 'start' }); }
});
$('#map').addEventListener('keydown', e => { const s = e.target.closest('[data-spot]'); if (s && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); mapSel = s.dataset.spot; renderMap(); } });
function goSpot(id, sp) { st.spot = id; if (sp) st.sp = sp; st.temp = null; $('#q-spot').value = id; fillSpecies(); renderSegs(); touched = true; save(); location.hash = 'hoy'; renderHoy(); scrollTo(0, 0); }

/* ---------- ESPECIES ---------- */
let eF = 'todas';
function renderEsp() {
  const q = $('#e-q').value.trim().toLowerCase(), m = new Date().getMonth() + 1, onlyNow = $('#e-now').checked;
  $('#e-f').innerHTML = [['todas', 'Todas'], ['mar', 'Mar'], ['rio', 'Río'], ['embalse', 'Embalse']].map(([v, l]) => `<button type="button" data-ef="${v}" aria-pressed="${eF === v}">${l}</button>`).join('');
  const RK = { rio: 0, embalse: 0, mixto: 1, mar: 2 }; const list = [...D.species].sort((a, b) => (RK[a.tipo] ?? 1) - (RK[b.tipo] ?? 1)).filter(s => (eF === 'todas' || s.tipo === eF || (eF === 'mar' && s.tipo === 'mixto')) && (!q || (s.nombre + ' ' + s.cientifico).toLowerCase().includes(q)) && (!onlyNow || inSeason(s, m)));
  $('#e-grid').innerHTML = list.map(s => `<button class="sp" type="button" data-open="${s.id}">${spPhoto(s.id) ? `<img class="spimg" src="${sized(spPhoto(s.id), 'media')}" alt="${esc(s.nombre)}" width="560" height="300" loading="lazy" decoding="async">` : fishSvg(s)}<span><b style="font-size:19px">${esc(s.nombre)}</b><br><i class="mut" style="font-size:14px">${esc(s.cientifico)}</i></span><span class="tags"><span class="pill" style="background:var(--bg)">${esc(TIPO[s.tipo] || s.tipo)}</span>${s.talla_minima_cm ? `<span class="pill" style="background:var(--bg)">Talla ${s.talla_minima_cm} cm*</span>` : ''}<span class="pill" style="background:var(--bg)">Dificultad ${'●'.repeat(s.dificultad || 0)}${'○'.repeat(5 - (s.dificultad || 0))}</span></span><span class="months">${MES.map((n, i) => `<span class="${inSeason(s, i + 1) ? 'on' : ''}${i + 1 === m ? ' now' : ''}">${n[0].toUpperCase()}</span>`).join('')}</span><span class="mut" style="font-size:14px">${esc(s.horas_mejores)}</span></button>`).join('') || '<p class="mut">Ninguna especie coincide con la búsqueda.</p>';
}
function openSpecies(id) {
  const s = SP[id]; if (!s) return;
  const spots = D.spots.filter(p => p.especies.includes(id));
  const sph = spPhoto(id);
  $('#dlg-b').innerHTML = `${sph ? `<img class="spimg" style="height:220px" src="${sph.file}" alt="${esc(s.nombre)}" width="760" height="220" decoding="async"><a class="credit" style="color:var(--mut)" href="${esc(sph.url)}" rel="noopener">${esc(credit(sph))}</a>` : fishSvg(s)}<h2>${esc(s.nombre)}</h2><p class="mut" style="margin:0"><i>${esc(s.cientifico)}</i> · ${esc(D.groups[s.grupo]?.g || '')}</p>
  <div class="months" style="margin:4px 0">${MES.map((n, i) => `<span class="${inSeason(s, i + 1) ? 'on' : ''}">${n}</span>`).join('')}</div>
  <p style="margin:0"><b>Dónde vive:</b> ${esc(s.habitat)}</p><p style="margin:0"><b>Mejores horas:</b> ${esc(s.horas_mejores)}</p><p style="margin:0"><b>Condiciones ideales:</b> ${esc(s.condiciones_ideales)}</p>
  <p style="margin:0"><b>Temperatura del agua:</b> activa entre ${s.prof.temp[0]} y ${s.prof.temp[2]} °C, mejor hacia ${s.prof.temp[1]} °C (estimación del modelo)</p>
  <p style="margin:0"><b>Talla mínima:</b> ${s.talla_minima_cm ? s.talla_minima_cm + ' cm' : 'consultar normativa'}${s.talla_nota ? ' — ' + esc(s.talla_nota) : ''}</p><p style="margin:0"><b>Vedas y cupos:</b> ${esc(s.veda_notas || 'Verificar normativa autonómica')}</p>
  <p style="margin:0"><b>Técnicas:</b> ${(s.tecnicas || []).map(esc).join(', ')}</p>
  ${(s.senuelos || []).length ? `<h3>Señuelos</h3><div>${s.senuelos.map(l => lureRow({ l, why: [] }, false)).join('')}${shopNote()}</div><a class="btn" href="#senuelos" data-shop="${id}">Ver señuelos en la tienda</a>` : ''}
  ${(s.cebos_naturales || []).length ? `<p style="margin:0"><b>Cebos naturales:</b> ${s.cebos_naturales.map(esc).join(', ')}</p>` : ''}
  ${(s.consejos || []).length ? `<h3>Consejos</h3><ul style="margin:0;padding-left:1.1em">${s.consejos.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
  ${spots.length ? `<h3>Dónde buscarla</h3><div class="tags">${spots.map(p => `<button type="button" class="pill" style="border:0;min-height:40px" data-go="${esc(p.id)}" data-gosp="${id}">${esc(p.nombre)}</button>`).join('')}</div>` : ''}
  <p class="mut" style="font-size:13px;margin:0">* Datos orientativos: tallas, cupos y vedas cambian por comunidad y caladero.</p>`;
  const d = $('#dlg'); if (!d.open) d.showModal();
}
$('#e-grid').addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (b) openSpecies(b.dataset.open); });
$('#e-f').addEventListener('click', e => { const b = e.target.closest('[data-ef]'); if (b) { eF = b.dataset.ef; renderEsp(); } });
$('#e-q').addEventListener('input', renderEsp); $('#e-now').addEventListener('change', renderEsp);
$('#dlg-x').addEventListener('click', () => $('#dlg').close());
$('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg') $('#dlg').close(); const g = e.target.closest('[data-go]'); if (g) { $('#dlg').close(); goSpot(g.dataset.go, g.dataset.gosp); } });

/* ---------- SEÑUELOS ---------- */
const CR = {
  clara: { sol: [['Natural translúcido', '#c3ccd3', 'Sardina, anchoa, ghost: imitar lo que hay, sin destellos exagerados.'], ['Verde agua / ayu', '#9aa86a', 'Lomo oscuro y vientre claro, como el pez pasto.']], alba: [['Plateado con destello', '#cfd6e6', 'El flash se ve de lejos con poca luz.'], ['Blanco perla', '#efece2', 'Silueta clara contra el fondo.']], nublado: [['Plateado / holográfico', '#cfd6e6', 'Aprovecha la poca luz para reflejar.'], ['Sardina natural', '#93acbd', 'Seguro en agua clara.']], noche: [['Negro', '#1b1b1d', 'La mejor silueta vista desde abajo contra el cielo.'], ['Blanco perla', '#efece2', 'Alternativa visible con luna.']] },
  tomada: { sol: [['Chartreuse', '#c6e63a', 'El color más visible en agua verdosa.'], ['Blanco', '#f4f4ef', 'Contraste sin asustar.']], alba: [['Chartreuse / blanco', '#c6e63a', 'Contraste máximo en la transición de luz.'], ['Naranja / firetiger', '#f08a1c', 'Destaca en agua tomada y teñida.']], nublado: [['Firetiger', '#f08a1c', 'Funciona bien en días grises.'], ['Blanco', '#f4f4ef', 'Silueta clara.']], noche: [['Negro', '#1b1b1d', 'Silueta.'], ['Luminiscente', '#e9f7c9', 'Calamar y sepia: tela o cuerpo fosforescente.']] },
  turbia: { sol: [['Negro / azul', '#1b1b1d', 'La silueta oscura se ve mejor que cualquier color en agua sucia.'], ['Chartreuse fluor', '#d6f53a', 'Si quieres color, el más visible.']], alba: [['Negro / azul', '#1b1b1d', 'Silueta más ruido o vibración.'], ['Chartreuse fluor', '#d6f53a', 'Visible a corta distancia.']], nublado: [['Negro / azul', '#1b1b1d', 'Silueta.'], ['Rojo / naranja', '#d23b2b', 'Contraste en agua color café.']], noche: [['Negro', '#1b1b1d', 'Silueta y señuelos con ruido.'], ['Luminiscente', '#e9f7c9', 'Solo cefalópodos y pesca a corta distancia.']] }
};
const TYPE_Q = ['señuelo minnow pesca', 'vinilo pesca cabeza plomada', 'señuelo superficie popper pesca', 'jig metálico pesca', 'cucharilla giratoria pesca', 'señuelo crankbait pesca', 'spinnerbait pesca', 'kit drop shot texas pesca', 'jibionera pesca calamar', 'moscas pesca trucha'];
const TYPES = [
  ['Minnow / jerkbait', /minnow|jerk/, 'Pez de plástico duro con babero: nada a una profundidad fija y se para en tirones.', 'Amanecer, atardecer, espumas, agua tomada.'],
  ['Vinilo con cabeza plomada', /vinilo|shad|paddle|jig ?head|cabeza/, 'Cuerpo blando con cola vibrátil; se pesca a cualquier profundidad.', 'Corriente, pleno día, fondo, agua fría.'],
  ['Superficie (paseante, popper)', /superficie|popper|walker|stick|pencil|paseante/, 'Trabaja arriba, en zigzag o salpicando. Picadas visibles.', 'Poca luz, calma o rizado leve, peces cazando arriba.'],
  ['Jig metálico / casting jig', /jig met|metal|casting|jigging|cuchar[oó]n/, 'Pieza de metal pesada: se lanza lejos y baja rápido.', 'Pelágicos en superficie, viento, corriente fuerte.'],
  ['Cucharilla giratoria', /cucharilla|giratoria|spinner/, 'Pala que gira y vibra: clásica de río.', 'Trucha, lucio, black bass, agua tomada.'],
  ['Crankbait / vibración', /crank|lipless|vibra/, 'Babero grande o sin babero: vibra fuerte y rebota en el fondo.', 'Black bass, lucioperca, agua turbia.'],
  ['Spinnerbait / chatterbait', /spinnerbait|chatter|buzz/, 'Brazo de alambre con palas: no se engancha y hace mucho ruido.', 'Vegetación, agua turbia, viento.'],
  ['Montajes texas / drop shot / ned', /texas|drop|ned|carolina|wacky/, 'Vinilos finos sin anzuelo a la vista, pesca lenta.', 'Peces apáticos, frío, tras el frente, pleno sol.'],
  ['Jibionera / egi / potera', /jibion|egi|potera|calamar/, 'Imitación de gamba o pez con coronas de púas.', 'Calamar y sepia; de noche con luz cerca.'],
  ['Mosca / ninfa', /mosca|ninfa|seca|streamer/, 'Pesca con cola de rata; imita insectos o alevines.', 'Trucha y salmón, ríos de montaña.']
];
const shop = { sp: null, luz: 'alba', agua: st.cond.agua || 'clara' };
const LUZ_T = { alba: 'Amanecer o atardecer', sol: 'Pleno sol', nublado: 'Nublado', noche: 'Noche' }, AGUA_T = { clara: 'Clara', tomada: 'Algo turbia', turbia: 'Muy turbia' };
const segHtml = (o, key) => Object.entries(o).map(([k, t]) => '<button type="button" data-k="' + k + '" aria-pressed="' + (shop[key] === k) + '">' + t + '</button>').join('');
const hasGear = s => (s.senuelos || []).length || (s.cebos_naturales || []).length;
function renderShopSpecies() {
  const R0 = { rio: 0, embalse: 0, mixto: 1, mar: 2 }, fav = prefs || DEF_PREFS, rk = s => s.id === shop.sp ? -2 : fav.includes(s.id) ? -1 : R0[s.tipo] ?? 1;
  $('#l-sps').innerHTML = D.species.filter(hasGear).sort((a, b) => rk(a) - rk(b)).map(s => '<button type="button" class="chip" data-sp="' + s.id + '" aria-pressed="' + (s.id === shop.sp) + '"><i style="' + bgMini(spPhoto(s.id)) + '"></i>' + esc(s.nombre.split(' (')[0]) + '</button>').join('');
  $('#l-sps').scrollLeft = 0;
}
function renderLureTool() {
  const sp = hasGear(SP[shop.sp] || {}) ? SP[shop.sp] : SP.black_bass, name = sp.nombre.split(' (')[0].toLowerCase();
  document.querySelectorAll('#l-sps .chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.sp === sp.id));
  $('#l-luz').innerHTML = segHtml(LUZ_T, 'luz'); $('#l-agua').innerHTML = segHtml(AGUA_T, 'agua');
  const L = rankLures(sp, shop.luz, shop.agua), P = L.flatMap(x => modelsOf(x.l).map(m => ({ l: x.l, m, kind: kindOf(x.l, m), why: x.why })));
  $('#l-fnote').hidden = $('#l-colbox').hidden = !P.length;
  $('#l-title').textContent = P.length ? 'Señuelos para ' + name : 'Cebo para ' + name;
  $('#l-sum').textContent = LUZ_T[shop.luz] + ', agua ' + AGUA_T[shop.agua].toLowerCase() + (P.length ? '. ' + (P.length === 1 ? '1 modelo' : P.length + ' modelos') + ', el más adecuado primero.' : '.');
  const cebo = sp.cebos_naturales?.length ? '<div class="bait"><div><b>' + (P.length ? 'También pica a cebo' : 'Se pesca sobre todo con cebo') + '</b><p class="mut">' + esc(cap(sp.cebos_naturales.join(', '))) + '.</p></div>' + CTA('cebo pesca ' + name, '', 'Ver cebos en Amazon', 'btn ghost buy') + '</div>' : '';
  $('#l-out').innerHTML = (P.length ? '<div class="prods">' + P.map((x, k) => prodCard(x, k === 0)).join('') + '</div>' : '') + cebo + shopNote();
  $('#l-colors').innerHTML = CR[shop.agua][shop.luz].map(([n, c, d]) => '<div class="sw"><i style="background:' + c + '"></i><div><b>' + n + '</b><div class="mut" style="font-size:14px">' + d + '</div></div></div>').join('');
}
const TYPE_K = ['minnow', 'cabeza', 'superficie', 'jig', 'cucharilla', 'crankbait', 'spinnerbait', 'texas', 'egi', 'mosca'];
function renderTypes() {
  const who = rx => D.species.filter(s => (s.senuelos || []).some(l => rx.test((l.tipo || '').toLowerCase()))).map(s => s.nombre.split(' (')[0]);
  $('#l-types').innerHTML = TYPES.map(([n, rx, a, b], k) => '<article class="prod"><div class="pimg">' + luImg({ tipo: n, color: '' }, n, TYPE_K[k], 'pi', 720, 480) + '</div><div class="pb"><h3>' + n + '</h3><p>' + a + '</p><dl><dt>Cuándo</dt><dd>' + b + '</dd><dt>Para</dt><dd>' + esc(who(rx).slice(0, 5).join(', ') || 'Varias especies') + '</dd></dl>' + CTA(TYPE_Q[k], n, 'Ver modelos en Amazon', 'btn ghost buy') + '</div></article>').join('');
  $('#l-cred').innerHTML = Object.entries(PH).filter(([k]) => k.startsWith('lu-')).map(([, p]) => '<li><a href="' + esc(p.url) + '" rel="noopener">' + esc(p.autor) + ', ' + esc(p.licencia) + '</a></li>').join('');
}
$('#l-sps').addEventListener('click', e => { const b = e.target.closest('[data-sp]'); if (b) { shop.sp = b.dataset.sp; renderLureTool(); } });
for (const key of ['luz', 'agua']) $('#l-' + key).addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { shop[key] = b.dataset.k; renderLureTool(); $('#l-' + key + ' [aria-pressed=true]').focus(); } });
document.addEventListener('click', e => { const a = e.target.closest('[data-shop]'); if (a) { shop.sp = a.dataset.shop; const d = a.closest('dialog'); if (d) d.close(); if (done.sen) { renderShopSpecies(); renderLureTool(); } } });

/* ---------- CIENCIA ---------- */
function renderCiencia() {
  $('#s-lead').textContent = 'Lo que más decide es la temperatura del agua y la temporada; después, la luz del amanecer y el atardecer y, en el mar, que el agua se mueva con la marea. La presión, la luna y las tablas solunares pesan poco según los estudios: esta app las cuenta, pero con poco peso.';
  $('#s-toc').innerHTML = D.science.headings.map(h => `<a href="#ciencia" data-to="${h.id}">${esc(h.t)}</a>`).join('');
  const EV = [['Temperatura y temporada', 3, 'Puerta multiplicativa', 'Fuera del rango de la especie el índice cae hasta un 55 %.'], ['Luz: amanecer y atardecer', 3, 'hasta 38 puntos', 'Curva gaussiana de ~1 h centrada en el orto y el ocaso.'], ['Marea y corriente', 2, 'hasta 28 puntos', 'Máxima a media marea; la estoa resta. Casi nula en el Mediterráneo.'], ['Viento, oleaje y turbidez', 2, '±8–30 %', 'Brisa y espuma suman; temporal y agua muy sucia restan.'], ['Presión (tendencia)', 1, '±15 %', 'Útil como señal de frente: bajando suma, tras el frente resta.'], ['Fase lunar', 1, 'hasta 4 puntos', 'Efecto pequeño (~5 % en estudios con lucio y muskie).'], ['Periodos solunares', 1, 'hasta 10 puntos', 'Estudios de 1950 y 2023 no hallaron relación con las capturas.']];
  $('#s-ev').innerHTML = EV.map(([n, l, w, d]) => `<div class="ev"><b>${n}</b><p class="mut" style="margin:0;font-size:14px">${d}</p><div style="text-align:right"><div class="lvl" title="Evidencia ${['', 'baja', 'media', 'alta'][l]}">${[1, 2, 3].map(k => `<i class="${k <= l ? 'on' : ''}"></i>`).join('')}</div><small class="mut">${w}</small></div></div>`).join('');
  $('#s-model').innerHTML = `<p>Para cada cuarto de hora del día la app calcula la posición del sol y de la luna en tu lugar, la marea aproximada y suma puntos:</p><p><b>Índice = (base + luz + solunar + luna + marea) × meteo × temperatura × temporada</b></p><ul style="padding-left:1.1em"><li><b>Luz:</b> e<sup>−(Δt)²/2σ²</sup> con σ ≈ 57 min alrededor del orto y el ocaso, más un extra nocturno en especies de noche y una resta con sol alto.</li><li><b>Solunar:</b> tránsito y antitránsito lunar (σ ≈ 42 min) y salida o puesta de luna, al 60 %.</li><li><b>Marea:</b> velocidad del agua |dh/dt| respecto al máximo; la estoa resta. Mareas vivas suman un 30 %.</li><li><b>Temperatura:</b> lineal entre mínimo, óptimo y máximo de la especie: de ×0,64 a ×1.</li><li><b>Temporada:</b> ×0,82 fuera de los mejores meses.</li></ul><p class="mut" style="font-size:14px">Los pesos salen del informe de abajo. Los rangos de temperatura por especie son estimaciones: tu diario de capturas es la mejor forma de calibrarlos.</p>`;
  $('#s-body').innerHTML = D.science.html;
  $('#s-src').innerHTML = D.fuentes.map(u => /^https?:/.test(u) ? `<li><a href="${esc(u)}" rel="noopener">${esc(u)}</a></li>` : `<li>${esc(u)}</li>`).join('') + `<li>${esc(D.licencias)} Las fotos están recortadas y reducidas de tamaño.</li>` + Object.values(PH).map(p => `<li><a href="${esc(p.url)}" rel="noopener">${esc(p.file.replace('images/', ''))}</a>: ${esc(p.autor)}, ${esc(p.licencia)}</li>`).join('');
}
$('#s-toc').addEventListener('click', e => { const a = e.target.closest('[data-to]'); if (!a) return; e.preventDefault(); document.getElementById(a.dataset.to)?.scrollIntoView({ behavior: 'smooth' }); });

/* ---------- COTOS Y NORMAS ---------- */
let kReg = 'Comunidad de Madrid', kAll = false;
const CLAVES = {
  'Comunidad de Madrid': ['Norma: Orden 815/2026 (BOCM 9 de abril de 2026), prorrogada hasta la siguiente.', 'Los lunes, captura y suelta obligatoria de especies autóctonas en toda la Comunidad.', 'Zona truchera: trucha del 2.º domingo de marzo al 3.er domingo de julio; los jueves no festivos no se pesca.', 'Black bass, lucio, lucioperca, carpa, alburno, trucha arcoíris y cangrejos: sin cupo ni talla, y no se pueden devolver al agua.', 'Pez gato, gambusia y percasol no son pescables.', 'Vedado: todas las aguas del Parque Nacional de la Sierra de Guadarrama, El Batán y el perímetro no acotado de Santillana y Pedrezuela. En 2026 el coto V Horcajo está vedado.', 'Licencia autonómica: 15 € un año, 55 € cinco años; interautonómica 25 €.', 'La nueva Ley 4/2026 de Caza y Pesca entra en vigor el 6 de enero de 2027, según la web de la Comunidad: revisa si cambia algo.'],
  'Castilla-La Mancha': ['Norma: Orden 20/2026 (DOCM 12 de febrero de 2026).', 'Trucha común: solo sin muerte en toda la comunidad.', 'Aguas trucheras: baja montaña del 1 de abril al 30 de septiembre; alta montaña del 1 de mayo al 15 de octubre.', 'Guadalajara cierra casi todas las trucheras el 31 de julio (30 de septiembre en El Vado, Pálmaces, Alcorlo, Beleña, Henares y Tajo).', 'Lucio, lucioperca, siluro y carpa solo en las masas listadas: Entrepeñas, Buendía, Bolarque, Alarcón, Contreras, Tajo toledano, etc.', 'Embarcaciones prohibidas en aguas trucheras y en el Tajo entre las presas de Zorita y Almoguera.', 'Alarcón prohíbe pez vivo, boilies de huevo y clonks; en Azután se prohíbe cebar.', 'Licencia: unos 8,88 € al año según la ficha de tasa (sin confirmar); los residentes no pagan.'],
  'Castilla y León': ['Plazo abierto: la solicitud del sorteo de cotos de 2027 es del 1 al 15 de diciembre. El sorteo es el 8 de enero de 2027, la elección desde el 18 de enero y los permisos sobrantes desde el 9 de marzo.', 'Aguas libres: trucha con cupo 0 (en la práctica, sin muerte).', 'Ávila y Segovia abren el 3.er sábado de marzo y cierran el 15 de julio (Ávila) y el 31 de julio (Segovia); Alberche, Tormes bajo, Eresma, Moros y Riaza siguen hasta el 15 de octubre.', 'Ciprínidos: 2 por especie y día; 0 del 1 de mayo al 15 de julio.', 'Licencia: 15,20 € por 5 años, bonificada al 100 % en 2026 y 2027; interautonómica 25 €.', 'Pago de cotos solo con tarjeta; el permiso es nominal con localizador.', 'Norma leída: Orden MAV/1570/2024. La de cotos vigente en 2026 (MAV/1506/2025) no se pudo abrir: consulta la web.']
};
const para = t => esc(t).split(/(?<=\.)\s+(?=[A-ZÁÉÍÓÚ(])/).reduce((a, x) => { const l = a[a.length - 1]; if (l && l.length < 380) a[a.length - 1] += ' ' + x; else a.push(x); return a; }, []).map(x => `<p style="margin:.3em 0 .7em">${x}</p>`).join('');
function renderCotos() {
  $('#k-reg').innerHTML = D.regiones.map(r => `<button type="button" data-reg="${esc(r.comunidad)}" aria-pressed="${r.comunidad === kReg}">${esc(r.comunidad)}</button>`).join('');
  const r = D.regiones.find(x => x.comunidad === kReg) || D.regiones[0];
  const link = (u, t, ghost) => safeUrl(u) ? `<a class="btn${ghost ? ' ghost' : ''}" href="${esc(u)}" rel="noopener">${t}</a>` : '';
  $('#k-norm').innerHTML = `<div class="card" style="grid-column:span 2"><h3>Normas de pesca</h3><p class="mut" style="font-size:14px;margin:.3em 0 .8em">${esc(r.norma_vigente || '')}</p><ul style="padding-left:1.1em;margin:.2em 0 1em">${(CLAVES[r.comunidad] || []).map((x, i) => `<li style="margin-bottom:6px">${i === 0 && /Plazo abierto/.test(x) ? '<b>' + esc(x) + '</b>' : esc(x)}</li>`).join('')}</ul><details><summary style="cursor:pointer;font-weight:700;min-height:44px">Normativa completa (resumen de la investigación)</summary><div style="font-size:15px;margin-top:8px">${para(r.normativa_resumen || '')}</div></details><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${link(r.url_norma, 'Leer la norma oficial', true)}</div></div>
  <div class="card"><h3>Licencia</h3><div style="font-size:15px;margin:.5em 0 1em">${para(r.licencia || '')}</div><div style="display:grid;gap:8px">${link(r.url_licencia, 'Sacar y pagar la licencia')}${link(r.url_licencia_inmediata, 'Licencia de 1 mes al momento', true)}</div><h3 style="margin-top:18px">Permisos de cotos</h3><p style="font-size:15px">${esc(r.como_reservar || '')}</p>${link(r.url_reserva_cotos, 'Reservar y pagar cotos')}</div>`;
  const q = $('#k-q').value.trim().toLowerCase(), f = $('#k-sp').value;
  const list = D.cotos.filter(c => c.comunidad === r.comunidad && (!f || c.especies.includes(f)) && (!q || [c.nombre, c.rio_o_embalse, c.municipio, c.provincia].join(' ').toLowerCase().includes(q)));
  $('#k-ct').textContent = list.length + ' cotos en ' + r.comunidad;
  const row = (k, v) => v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : '';
  $('#k-more').hidden = kAll || list.length <= 6; $('#k-more').textContent = `Ver los ${list.length} cotos`;
  $('#k-cotos').innerHTML = (kAll ? list : list.slice(0, 6)).map(c => { const u = safeUrl(c.url_reserva) || safeUrl(r.url_reserva_cotos); const sp = D.spots.find(p => p.coto === c.id); return `<div class="coto"><b style="font-size:18px">${esc(c.nombre)}</b><span class="tags"><span class="pill" style="background:var(--bg)">${esc(c.tipo)}</span><span class="pill" style="background:var(--bg)">${esc(c.provincia || '')}</span>${c.especies.map(e => `<span class="pill" style="background:var(--bg)">${esc(SP[e]?.nombre.split(' (')[0] || e)}</span>`).join('')}</span><dl>${row('Agua', c.rio_o_embalse)}${row('Municipio', c.municipio)}${row('Temporada', c.temporada)}${row('Días', c.dias_habiles)}${row('Permisos', c.permisos_dia)}${row('Precio', c.precio || 'no publicado')}${row('Cupo', c.cupo)}</dl>${c.como_reservar || c.notas ? `<details style="font-size:14px"><summary style="cursor:pointer;font-weight:600;min-height:36px">Cómo reservar y notas</summary>${c.como_reservar ? `<p style="margin:.3em 0">${esc(c.como_reservar)}</p>` : ''}${c.notas ? `<p class="mut" style="margin:.3em 0">${esc(c.notas)}</p>` : ''}</details>` : ''}<div style="display:flex;gap:8px;flex-wrap:wrap">${u ? `<a class="btn" href="${esc(u)}" rel="noopener">Reservar y pagar</a>` : ''}${sp ? `<button class="btn ghost" type="button" data-go="${esc(sp.id)}">Previsión</button>` : ''}</div></div>`; }).join('') || '<p class="mut">Ningún coto coincide.</p>';
  const T = D.tramos.filter(t => t.comunidad === r.comunidad);
  $('#k-ved-t').textContent = `Ver los ${T.length} tramos de ${r.comunidad}`;
  $('#k-ved').innerHTML = `<thead><tr><th>Tramo</th><th>Río</th><th>Desde – hasta</th><th>Qué es</th><th>Vigencia</th></tr></thead><tbody>${T.map(t => `<tr><td><b>${esc(t.nombre)}</b>${t.provincia ? '<br><span class="mut">' + esc(t.provincia) + '</span>' : ''}</td><td>${esc(t.rio)}</td><td>${esc([t.desde, t.hasta].filter(x => x && x !== '-').join(' – '))}</td><td>${/vedad|prohib|refugio/i.test(t.motivo) ? '<span class="pill" style="background:#d0505a;color:#fff">Vedado</span> ' : /suelta|sin muerte/i.test(t.motivo) ? '<span class="pill">Sin muerte</span> ' : ''}${esc(t.motivo)}</td><td>${esc(t.vigencia)}${safeUrl(t.fuente_url) ? ` · <a href="${esc(t.fuente_url)}" rel="noopener">fuente</a>` : ''}</td></tr>`).join('')}</tbody>`;
  $('#k-src').textContent = (r.comunidad === 'Comunidad de Madrid' ? (D.madridMeta?.aviso || '') : (D.alrAviso || '')) + ' Precios y plazas cambian cada temporada: confirma siempre en la web oficial antes de ir.';
}
$('#k-reg').addEventListener('click', e => { const b = e.target.closest('[data-reg]'); if (!b) return; kReg = b.dataset.reg; kAll = false; renderCotos(); });
$('#k-more').addEventListener('click', () => { kAll = true; renderCotos(); });
$('#k-q').addEventListener('input', renderCotos); $('#k-sp').addEventListener('change', renderCotos);
$('#k-cotos').addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) goSpot(g.dataset.go); });

/* ---------- DIARIO ---------- */
let log = store.get('log', null), trash = null;
log = (log || []).filter(e => !e.ej);   // antes había capturas de ejemplo
function idxFor(e) {
  const s = SPOT[e.spot], sp = SP[e.sp]; if (!s || !sp) return '';
  const day = parseYmd(e.date), f = forecast(e.spot, e.sp, day, st.cond, null);
  const m = /^(\d{1,2}):?(\d{2})?$/.exec(e.hora || ''); if (!m) return f.dayScore;
  const i = Math.min(96, Math.round((+m[1] * 60 + +(m[2] || 0)) / 15)); return Math.round(f.pts[i].v);
}
function renderDiario() {
  const n = log.length, kinds = new Set(log.map(e => e.sp)).size, big = log.reduce((a, e) => Math.max(a, +e.kg || 0), 0), rel = n ? Math.round(log.filter(e => e.sol).length / n * 100) : 0;
  const idx = log.map(idxFor).filter(v => v !== ''), avg = idx.length ? Math.round(idx.reduce((a, b) => a + b, 0) / idx.length) : 0;
  $('#d-stats').innerHTML = [[n, 'capturas'], [kinds, 'especies'], [big ? big.toFixed(1) + ' kg' : '—', 'mayor pieza'], [rel + ' %', 'devueltas'], [avg || '—', 'índice medio al picar']].map(([v, l]) => `<div class="card stat"><b>${v}</b>${l}</div>`).join('');
  $('#d-table').innerHTML = `<thead><tr><th>Fecha</th><th>Especie</th><th>Lugar</th><th>Peso / talla</th><th>Señuelo</th><th>Índice</th><th></th></tr></thead><tbody>${[...log].sort((a, b) => (b.date + b.hora).localeCompare(a.date + a.hora)).map(e => `<tr><td>${esc(FD.format(parseYmd(e.date)))} ${esc(e.hora)}${e.ej ? ' <span class="pill">Ejemplo</span>' : ''}</td><td>${esc(SP[e.sp]?.nombre.split(' (')[0] || e.sp)}</td><td>${esc(SPOT[e.spot]?.nombre || e.spot)}</td><td>${e.kg ? esc(e.kg) + ' kg' : ''}${e.cm ? ' · ' + esc(e.cm) + ' cm' : ''}${e.sol ? ' · devuelta' : ''}</td><td>${esc(e.lure)}</td><td>${idxFor(e)}</td><td><button class="btn ghost" type="button" data-del="${e.id}" aria-label="Borrar captura">Borrar</button></td></tr>`).join('')}</tbody>`;
  $('#d-stats').hidden = !n; $('#d-copy').hidden = !n; $('#d-undo').hidden = !trash;
  const cnt = id => log.filter(e => e.sp === id).length;
  const col = D.species.filter(s => (s.temporada_mejor?.length && D.spots.some(p => p.area && p.tipo_agua !== 'vedado' && p.especies.includes(s.id))) || cnt(s.id)), got = col.filter(s => cnt(s.id)).length;
  $('#d-col-t').textContent = got ? `Llevas ${got} de ${col.length} especies. Pulsa una que te falte para ver dónde buscarla.` : `Hay ${col.length} especies que pescar cerca de Madrid. Cada una se ilumina con tu primera captura. Pulsa cualquiera para ver dónde buscarla.`;
  $('#d-col').innerHTML = col.sort((x, y) => !!cnt(y.id) - !!cnt(x.id)).map(s => {
    const c = cnt(s.id), kg = Math.max(0, ...log.filter(e => e.sp === s.id).map(e => +e.kg || 0));
    return `<button type="button" data-col="${s.id}" class="${c ? 'got' : ''}"><i style="${bgMini(spPhoto(s.id))}"></i><span>${esc(short(s.id))}<small>${c ? (c === 1 ? '1 captura' : c + ' capturas') + (kg ? ', récord ' + String(kg).replace('.', ',') + ' kg' : '') : 'Sin pescar'}</small></span></button>`;
  }).join('');
  if (!n) $('#d-table').innerHTML = '<tbody><tr><td class="mut">Aún no hay capturas. Apunta la primera con el formulario.</td></tr></tbody>';
}
$('#d-form').addEventListener('submit', e => {
  e.preventDefault();
  const r = { id: Date.now(), date: $('#d-date').value || ymd(today()), hora: $('#d-hora').value.trim(), sp: $('#d-sp').value, spot: $('#d-spot').value, kg: parseFloat($('#d-kg').value) || null, cm: parseFloat($('#d-cm').value) || null, lure: $('#d-lure').value.trim(), sol: $('#d-sol').checked };
  const prev = log.filter(e => e.sp === r.sp), rec = prev.length && r.kg && r.kg > Math.max(0, ...prev.map(e => +e.kg || 0)), name = short(r.sp).toLowerCase();
  log.push(r); store.set('log', log); renderDiario();
  $('#d-msg').textContent = (!prev.length ? `¡Primera captura de ${name}! Ya la tienes en tu colección.` : rec ? `¡Nuevo récord de ${name}: ${String(r.kg).replace('.', ',')} kg!` : 'Captura guardada.') + ` El índice era ${idxFor(r)}.`;
  ['#d-kg', '#d-cm'].forEach(id => $(id).value = ''); $('#d-hora').value = hm(new Date());
});
$('#d-table').addEventListener('click', e => { const b = e.target.closest('[data-del]'); if (!b) return; const i = log.findIndex(x => String(x.id) === b.dataset.del); if (i < 0) return; trash = log.splice(i, 1)[0]; store.set('log', log); renderDiario(); });
$('#d-col').addEventListener('click', e => { const b = e.target.closest('[data-col]'); if (b) openSpecies(b.dataset.col); });
$('#d-undo').addEventListener('click', () => { if (!trash) return; log.push(trash); trash = null; store.set('log', log); renderDiario(); });
$('#d-copy').addEventListener('click', async () => {
  const csv = ['fecha;hora;especie;lugar;kg;cm;senuelo;devuelta', ...log.map(e => [e.date, e.hora, SP[e.sp]?.nombre, SPOT[e.spot]?.nombre, e.kg ?? '', e.cm ?? '', e.lure, e.sol ? 'sí' : 'no'].map(v => String(v ?? '').replace(/;/g, ',')).join(';'))].join('\n');
  try { await navigator.clipboard.writeText(csv); $('#d-msg').textContent = 'Diario copiado: pégalo en una hoja de cálculo.'; } catch { $('#d-msg').textContent = 'El navegador no dejó copiar.'; }
});

/* ---------- PORTADA: mejores sitios hoy, favoritos, bienvenida, buscador ---------- */
const DEF_PREFS = ['black_bass', 'trucha_comun', 'carpa', 'lucio'];
function renderTop() {
  const want = prefs?.length ? prefs : DEF_PREFS, t0 = today();
  const cand = D.spots.filter(p => p.area && p.tipo_agua !== 'vedado');
  const rows = [];
  for (const p of cand) {
    const sps = p.especies.filter(id => want.includes(id) && !inVeda(id, t0)); if (!sps.length) continue;
    let best = null; for (const id of sps) { const f = forecast(p.id, id, t0, st.cond, null); if (!best || f.dayScore > best.f.dayScore) best = { id, f }; }
    rows.push({ p, ...best, fav: favs.includes(p.id) });
  }
  rows.sort((a, b) => b.f.dayScore - a.f.dayScore);
  const names = want.map(id => SP[id]?.nombre.split(' (')[0].toLowerCase()).filter(Boolean);
  $('#t-sub').textContent = 'Para ' + names.join(', ') + '. Pulsa uno para ver su previsión.';
  $('#t-rail').innerHTML = rows.slice(0, 12).map(({ p, id, f, fav }) => { const own = spotPhoto(p), ph = own?.own ? own : spPhoto(id) || own; return `<button class="pc" type="button" data-go="${esc(p.id)}" data-gosp="${id}"><span class="ph" style="${bgCard(ph)}"><b>${f.dayScore}</b><span class="sp">${esc(SP[id].nombre.split(' (')[0])}</span></span><span class="tx"><strong>${fav ? '★ ' : ''}${esc(p.nombre)}</strong><span class="mut" style="font-size:14px">Mejor hora ${hm(f.wins[0]?.peak)} · ${esc(p.distancia_madrid || p.municipio || p.provincia || '')}</span><span style="font-size:14px">${esc(AGUA[p.tipo_agua] || '')}</span></span></button>`; }).join('') || '<p class="mut">No hay sitios para esas especies cerca de Madrid. Cambia tus especies.</p>';
}
function renderMine() {
  const l = favs.filter(id => SPOT[id]); $('#mine').hidden = !l.length; if (!l.length) return;
  $('#mine-l').innerHTML = l.map(id => {
    const p = SPOT[id], ids = p.especies.filter(x => SP[x]), want = ids.filter(x => (prefs || DEF_PREFS).includes(x));
    let b = null, w = null;
    for (const s of want.length ? want : ids) for (let k = 0; k < 7; k++) { const d = addDays(today(), k), v = forecast(id, s, d, st.cond, null).dayScore; if (!k && (!b || v > b.v)) b = { s, v }; if (!w || v > w.v) w = { v, d, k }; }
    if (!b) return '';
    const txt = p.tipo_agua === 'vedado' ? 'Vedado' : w.k === 0 ? 'Hoy es su mejor día de la semana' : `Mejor el ${DIAL[w.d.getDay()]}, con ${w.v}`;
    return `<button type="button" data-go="${esc(id)}" data-gosp="${b.s}"><i style="${bgMini(spotPhoto(p))}"></i><span><b>${esc(p.nombre)}</b><small>${txt}</small></span><b class="n">${b.v}</b></button>`;
  }).join('');
}
$('#mine-l').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) goSpot(b.dataset.go, b.dataset.gosp); });
$('#t-rail').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) goSpot(b.dataset.go, b.dataset.gosp); });
function toggleFav(id) { favs = favs.includes(id) ? favs.filter(x => x !== id) : [...favs, id]; store.set('favs', favs); }
$('#h-fav').addEventListener('click', () => { toggleFav(st.spot); $('#h-fav').setAttribute('aria-pressed', favs.includes(st.spot)); $('#h-msg').textContent = favs.includes(st.spot) ? 'Guardado en Tus sitios: verás cómo está cada día al entrar.' : 'Quitado de Tus sitios.'; renderMine(); renderTop(); });
$('#v-mapa').addEventListener('click', e => { const b = e.target.closest('[data-fav]'); if (!b) return; e.stopPropagation(); toggleFav(b.dataset.fav); renderMap(); }, true);
// bienvenida
const ONB = ['black_bass', 'trucha_comun', 'carpa', 'lucio', 'lucioperca', 'barbo', 'siluro', 'perca', 'trucha_arcoiris', 'cacho', 'tenca', 'boga'];
let chosen = new Set(prefs || DEF_PREFS);
function openOnb() {
  chosen = new Set(prefs || DEF_PREFS);
  $('#onb-sp').innerHTML = ONB.filter(id => SP[id]).map(id => `<button type="button" class="chip" data-pick="${id}" aria-pressed="${chosen.has(id)}"><i style="${bgMini(spPhoto(id))}"></i>${esc(SP[id].nombre.split(' (')[0])}</button>`).join('');
  $('#onb').showModal();
}
$('#onb-sp').addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (!b) return; const id = b.dataset.pick; chosen.has(id) ? chosen.delete(id) : chosen.add(id); b.setAttribute("aria-pressed", chosen.has(id)); });
$('#onb-ok').addEventListener('click', () => { prefs = [...chosen]; if (!prefs.length) prefs = DEF_PREFS; store.set('prefs', prefs); $('#onb').close(); if (!prefs.includes(st.sp)) { const p = D.spots.find(x => x.area === 'madrid' && x.tipo_agua !== 'vedado' && x.especies.includes(prefs[0])); if (p) { st.spot = p.id; st.sp = prefs[0]; $('#q-spot').value = p.id; fillSpecies(); save(); } } renderHoy(); renderTop(); });
$('#onb-skip').addEventListener('click', () => { if (!prefs) { prefs = DEF_PREFS; store.set('prefs', prefs); } $('#onb').close(); });
$('#t-prefs').addEventListener('click', openOnb);
// buscador
const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function search(q) {
  q = norm(q.trim()); if (q.length < 2) return '<p class="mut">Escribe al menos 2 letras.</p>';
  const r = [];
  for (const p of D.spots) if (norm(p.nombre + ' ' + (p.municipio || '') + ' ' + (p.provincia || '')).includes(q)) r.push(`<button type="button" data-r="spot:${esc(p.id)}"><i style="${bgMini(spotPhoto(p))}"></i><span><b>${esc(p.nombre)}</b><small>Lugar · ${esc(p.municipio || p.provincia || p.comunidad)}</small></span></button>`);
  for (const s of D.species) if (norm(s.nombre + ' ' + s.cientifico).includes(q)) r.push(`<button type="button" data-r="sp:${s.id}"><i style="${bgMini(spPhoto(s.id))}"></i><span><b>${esc(s.nombre)}</b><small>Especie</small></span></button>`);
  for (const c of D.cotos) if (norm(c.nombre + ' ' + c.rio_o_embalse + ' ' + c.municipio).includes(q)) r.push(`<button type="button" data-r="coto:${esc(c.comunidad)}"><i></i><span><b>${esc(c.nombre)}</b><small>Coto · ${esc(c.provincia || '')}</small></span></button>`);
  return r.slice(0, 30).join('') || '<p class="mut">Nada coincide. Prueba con el nombre del río, del embalse o del pueblo.</p>';
}
$('#b-search').addEventListener('click', () => { $('#srch-r').innerHTML = ''; $('#srch').showModal(); $('#srch-q').value = ''; $('#srch-q').focus(); });
$('#srch-q').addEventListener('input', e => { $('#srch-r').innerHTML = search(e.target.value); });
$('#srch').addEventListener('click', e => {
  if (e.target.id === 'srch') { $('#srch').close(); return; }
  const b = e.target.closest('[data-r]'); if (!b) return; const [k, v] = b.dataset.r.split(/:(.*)/); $('#srch').close();
  if (k === 'spot') { mapSel = v; location.hash = 'mapa'; route(); renderMap(); }
  if (k === 'sp') openSpecies(v);
  if (k === 'coto') { kReg = v; location.hash = 'cotos'; }
});

/* ---------- navegación ---------- */
const VIEWS = ['hoy', 'mapa', 'cotos', 'especies', 'senuelos', 'ciencia', 'diario'];
const done = {};
function route() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'hoy';
  VIEWS.forEach(k => $('#v-' + k).classList.toggle('on', k === v));
  document.querySelectorAll('nav a, .tabbar a').forEach(a => { if (a.getAttribute('href') === '#' + v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (v === 'hoy') { renderHoy(); renderMine(); renderTop(); }
  if (v === 'mapa') renderMap();
  if (v === 'especies' && !done.esp) { done.esp = 1; renderEsp(); }
  if (v === 'senuelos' && !done.sen) { done.sen = 1; if (!shop.sp) shop.sp = st.sp; renderShopSpecies(); renderLureTool(); renderTypes(); }
  if (v === 'ciencia' && !done.cie) { done.cie = 1; renderCiencia(); }
  if (v === 'diario') renderDiario();
  if (v === 'cotos') renderCotos();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (!b) return; st.mode = b.dataset.mode; save(); renderSegs(); renderHoy(); });
fillSelects(); $('#q-spot').value = st.spot; fillSpecies(); renderSegs();
$('#q-date').value = st.date; $('#d-date').value = st.date; $('#d-hora').value = hm(new Date()); $('#d-sp').value = st.sp; $('#d-spot').value = st.spot;
$('#k-sp').innerHTML = '<option value="">Todas</option>' + D.species.filter(x => x.tipo !== 'mar').sort((a, b) => a.nombre.localeCompare(b.nombre)).map(x => `<option value="${x.id}">${esc(x.nombre)}</option>`).join('');
$('#m-intro').textContent = `${D.spots.length} zonas de mar, ríos y embalses, ordenadas por cómo están hoy. En rojo, los vedados. La ubicación es aproximada.`;
$('#e-intro').textContent = `${D.species.length} especies de mar y agua dulce con temporada, horas, técnicas y señuelos. La franja verde marca los mejores meses; el contorno naranja, el mes actual.`;
addEventListener('hashchange', route); route(); loadLive();
}

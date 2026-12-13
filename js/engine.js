/* Motor de predicción de actividad de pesca.
   Astronomía basada en las fórmulas de SunCalc (V. Agafonkin, BSD) y Meeus simplificado.
   Marea: aproximación armónica M2+S2 con hora de pleamar ligada al tránsito lunar (establecimiento de puerto). */
(function (g) {
  const PI = Math.PI, rad = PI / 180, dayMs = 864e5, J1970 = 2440588, J2000 = 2451545, e = rad * 23.4397;
  const toDays = d => d.valueOf() / dayMs - 0.5 + J1970 - J2000;
  const rightAsc = (l, b) => Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l));
  const decl = (l, b) => Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
  const sidereal = (d, lw) => rad * (280.16 + 360.9856235 * d) - lw;
  const altitude = (H, phi, dec) => Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  const solarMeanAnomaly = d => rad * (357.5291 + 0.98560028 * d);
  const eclipticLong = M => M + rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + rad * 102.9372 + PI;
  function sunCoords(d) { const L = eclipticLong(solarMeanAnomaly(d)); return { dec: decl(L, 0), ra: rightAsc(L, 0) }; }
  function sunAlt(date, lat, lng) {
    const lw = rad * -lng, phi = rad * lat, d = toDays(date), c = sunCoords(d);
    return altitude(sidereal(d, lw) - c.ra, phi, c.dec) / rad;
  }
  function moonCoords(d) {
    const L = rad * (218.316 + 13.176396 * d), M = rad * (134.963 + 13.064993 * d), F = rad * (93.272 + 13.22935 * d);
    const l = L + rad * 6.289 * Math.sin(M), b = rad * 5.128 * Math.sin(F), dt = 385001 - 20905 * Math.cos(M);
    return { ra: rightAsc(l, b), dec: decl(l, b), dist: dt };
  }
  function moonAlt(date, lat, lng) {
    const lw = rad * -lng, phi = rad * lat, d = toDays(date), c = moonCoords(d);
    const H = sidereal(d, lw) - c.ra;
    let h = altitude(H, phi, c.dec);
    h -= rad * 0.95 * Math.cos(h) * 0; // paralaje despreciable para nuestro uso
    return h / rad;
  }
  function moonIllum(date) {
    const d = toDays(date), s = sunCoords(d), m = moonCoords(d), sdist = 149598000;
    const phi = Math.acos(Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra));
    const inc = Math.atan2(sdist * Math.sin(phi), m.dist - sdist * Math.cos(phi));
    const angle = Math.atan2(Math.cos(s.dec) * Math.sin(s.ra - m.ra), Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra));
    return { fraction: (1 + Math.cos(inc)) / 2, phase: 0.5 + 0.5 * inc * (angle < 0 ? -1 : 1) / PI };
  }

  // Muestreo de un día (local) cada 5 min para sacar eventos: salida/puesta sol, luna, tránsito y antitránsito
  function dayEvents(day0, lat, lng) {
    const step = 5 * 60000, n = 24 * 12;
    const ev = { sunrise: null, sunset: null, dawn: null, dusk: null, moonrise: null, moonset: null, transit: null, under: null };
    let pS = sunAlt(new Date(day0 - step), lat, lng), pM = moonAlt(new Date(day0 - step), lat, lng);
    let maxM = -99, minM = 99, tMax = null, tMin = null;
    for (let i = 0; i <= n; i++) {
      const t = new Date(day0 + i * step), s = sunAlt(t, lat, lng), m = moonAlt(t, lat, lng);
      const cross = (a, b, h) => (a < h && b >= h) ? 1 : (a >= h && b < h) ? -1 : 0;
      const interp = (a, b, h) => new Date(t - step + step * (h - a) / (b - a));
      let c = cross(pS, s, -0.833); if (c === 1 && !ev.sunrise) ev.sunrise = interp(pS, s, -0.833); if (c === -1 && !ev.sunset) ev.sunset = interp(pS, s, -0.833);
      c = cross(pS, s, -6); if (c === 1 && !ev.dawn) ev.dawn = interp(pS, s, -6); if (c === -1 && !ev.dusk) ev.dusk = interp(pS, s, -6);
      c = cross(pM, m, 0.133); if (c === 1 && !ev.moonrise) ev.moonrise = interp(pM, m, 0.133); if (c === -1 && !ev.moonset) ev.moonset = interp(pM, m, 0.133);
      if (m > maxM) { maxM = m; tMax = t; } if (m < minM) { minM = m; tMin = t; }
      pS = s; pM = m;
    }
    // descartar extremos en los bordes del día (no son verdaderos tránsitos)
    const edge = t => t && (t - day0 < 20 * 60000 || day0 + dayMs - t < 20 * 60000);
    ev.transit = edge(tMax) ? null : tMax; ev.under = edge(tMin) ? null : tMin;
    return ev;
  }

  // Marea astronómica aproximada: pleamar = tránsito lunar + establecimiento (horas). Amplitud según fase (vivas/muertas)
  const M2 = 12.4206012, S2 = 12;
  function lunarTransitNear(date, lng) {
    // hora (ms) del tránsito lunar por el meridiano local más cercano antes de date
    const d = toDays(date), c = moonCoords(d), lw = rad * -lng;
    let H = (sidereal(d, lw) - c.ra) / rad; H = ((H % 360) + 540) % 360 - 180; // ángulo horario (-180..180)
    return date.valueOf() - (H / 14.4921) * 3600000; // la luna recorre ~14.49°/h respecto al meridiano
  }
  function tide(date, port) {
    if (!port) return null;
    const amp = port.range / 2, est = port.est; // est = horas tras tránsito
    const tt = lunarTransitNear(date, port.lng) + est * 3600000;
    const phaseM2 = 2 * PI * ((date - tt) / 3600000) / M2;
    const ill = moonIllum(date); // vivas en nueva y llena
    const spring = Math.abs(Math.cos(2 * PI * (ill.phase - 0.05))); // 1 vivas, 0 muertas (≈1,5 días de retraso: "edad de la marea")
    const a = amp * (0.62 + 0.38 * spring);
    const h = a * Math.cos(phaseM2);
    const rate = -a * Math.sin(phaseM2) * 2 * PI / M2; // m/h
    return { h, rate, a, spring, coef: Math.round(45 + 70 * spring) };
  }

  const gauss = (x, mu, s) => Math.exp(-((x - mu) ** 2) / (2 * s * s));
  const hrs = (a, b) => (a - b) / 3600000;

  /* Índice 0-100 de actividad para una hora concreta.
     prof = perfil de la especie: {luz, noche, solunar, marea, tempOpt:[min,opt,max], presion}
     cond = condiciones introducidas por el usuario (o por defecto) */
  function score(t, ctx) {
    const { ev, prof, port, ill } = ctx;
    const cond = ctx.condAt ? ctx.condAt(t) : ctx.cond; // condiciones reales hora a hora o manuales
    const waterTemp = ctx.waterTempAt ? ctx.waterTempAt(t) : ctx.waterTemp;
    const parts = {};
    // 1. Luz: crepúsculos (gaussiana σ = 55 min centrada 15 min antes del orto y 15 min tras el ocaso)
    let lightPeak = 0;
    if (ev.sunrise) lightPeak = Math.max(lightPeak, gauss(hrs(t, ev.sunrise), -0.15, 0.95));
    if (ev.sunset) lightPeak = Math.max(lightPeak, gauss(hrs(t, ev.sunset), 0.2, 0.95));
    const sAlt = ctx.sunAltAt(t);
    const night = sAlt < -6 ? 1 : sAlt < 0 ? 0.5 : 0;
    const midday = sAlt > 35 ? Math.min(1, (sAlt - 35) / 30) : 0; // sol alto: menos actividad en aguas claras
    parts.luz = prof.luz * lightPeak + prof.noche * night - prof.sol * midday * (cond.nubes > 60 ? 0.4 : 1);
    // 2. Solunar: mayores (tránsito/antitránsito ±1 h), menores (orto/ocaso lunar ±30-45 min)
    let sol = 0;
    for (const k of ['transit', 'under']) if (ev[k]) sol = Math.max(sol, gauss(hrs(t, ev[k]), 0, 0.7));
    for (const k of ['moonrise', 'moonset']) if (ev[k]) sol = Math.max(sol, 0.6 * gauss(hrs(t, ev[k]), 0, 0.45));
    // coincidencia solunar + crepúsculo potencia
    parts.solunar = prof.solunar * sol * (1 + 0.5 * lightPeak);
    // 3. Fase lunar: ligera mejora cerca de llena/nueva (mareas vivas); de noche la luna llena ilumina (bueno calamar, malo lubina en agua clara)
    const syz = Math.abs(Math.cos(2 * PI * ill.phase));
    parts.luna = 4 * syz + (night ? prof.lunaNoche * ill.fraction : 0);
    // 4. Marea (solo mar): movimiento de agua. Máximo en las horas centrales de llenante/vaciante; repunte (estoa) penaliza
    parts.marea = 0;
    if (port && prof.marea) {
      const td = (ctx.tideAt && ctx.tideAt(t)) || tide(t, port);
      const mov = Math.min(1, Math.abs(td.rate) / (td.a * 2 * PI / M2 || 1));
      const flood = td.rate > 0 ? prof.llenante : 1;
      parts.marea = prof.marea * (mov * flood * (0.7 + 0.3 * td.spring) - 0.35 * (1 - mov)) * Math.min(1, port.range / 1.5); // casi nula en el Mediterráneo
    }
    // 5. Meteorología (multiplicadores)
    let mult = 1;
    const p = { bajando: 1.15, estable: 1, subiendo: 0.88, 'post-frente': 0.72 }[cond.presion] || 1;
    mult *= 1 + (p - 1) * prof.presion;
    // viento: brisa ligera mejora (rompe la superficie), temporal empeora; viento hacia costa = bueno para lubina
    const w = cond.viento;
    mult *= w < 5 ? 0.95 : w < 25 ? 1.05 : w < 40 ? 0.92 : 0.7;
    if (cond.costa && prof.espuma) mult *= 1.08;
    // oleaje real (m): mar de fondo moderado ayuda a la lubina; mar grande empeora y es peligroso
    if (cond.olas != null) { if (cond.olas > 3) mult *= 0.72; else if (cond.olas > 2.5) mult *= 0.85; }
    // nubosidad: cielo cubierto alarga los periodos activos de los depredadores
    if (cond.nubes > 60) mult *= 1 + 0.08 * prof.luz / 30;
    if (cond.lluvia === 'ligera') mult *= 1.04; if (cond.lluvia === 'fuerte') mult *= 0.85;
    if (cond.agua === 'turbia') mult *= prof.turbia ?? 0.9; if (cond.agua === 'tomada') mult *= prof.tomada ?? 1.05;
    // temperatura del agua respecto al rango de la especie
    const met = mult;
    const [tmin, topt, tmax] = prof.temp;
    const wt = waterTemp;
    let tf = wt <= tmin || wt >= tmax ? 0.35 : wt < topt ? 0.35 + 0.65 * (wt - tmin) / (topt - tmin) : 0.35 + 0.65 * (tmax - wt) / (tmax - topt);
    mult *= 0.45 + 0.55 * tf;
    parts.temp = tf;
    const raw = prof.base + parts.luz + parts.solunar + parts.luna + parts.marea;
    const v = Math.max(2, Math.min(100, raw * mult));
    return { v, parts, mult: met };
  }

  // Temperatura media del agua aproximada por zona y mes (°C). Fuentes: Puertos del Estado / Copernicus climatologías (valores redondeados)
  const SST = {
    cantabrico: [12.5, 12, 12.2, 13, 14.5, 17, 19.5, 20.5, 19.5, 17.5, 15, 13.5],
    galicia: [13, 12.6, 12.8, 13.4, 14.5, 16, 17.5, 18.2, 17.8, 16.4, 14.8, 13.6],
    atlantico_sur: [15.5, 15, 15.5, 16.5, 18, 20.5, 22, 23, 22, 20, 17.5, 16],
    estrecho: [15.5, 15, 15.2, 16, 17.5, 19.5, 21, 21.5, 21, 19.5, 17.5, 16.2],
    alboran: [15.5, 15, 15.3, 16.3, 18.5, 21.5, 24, 25, 23.5, 21, 18.5, 16.5],
    levante: [14, 13.5, 14, 15.5, 18.5, 22.5, 25.5, 26.5, 25, 22, 18.5, 15.5],
    cataluna: [13.5, 13, 13.3, 14.5, 17.5, 21.5, 24.5, 25.5, 23.5, 20.5, 17, 14.5],
    baleares: [14.5, 14, 14.2, 15.3, 18, 22, 25.5, 26.5, 25, 22, 19, 16],
    canarias: [19, 18.5, 18.5, 18.8, 19.6, 20.8, 22, 23, 23.5, 23, 21.5, 20],
    interior: [7, 8, 10, 13, 17, 21, 24, 24, 21, 16, 11, 8],
    montana: [5, 5.5, 7, 9, 11.5, 14, 16, 16, 14, 11, 8, 6]
  };

  g.Engine = { sunAlt, moonAlt, moonIllum, dayEvents, tide, score, SST, gauss };
})(typeof window !== 'undefined' ? window : globalThis);

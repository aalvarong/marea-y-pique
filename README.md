# Marea y Pique

Web para saber **cuándo y dónde pescar**, centrada en agua dulce en la Comunidad de Madrid y alrededores (Castilla-La Mancha y Castilla y León), con zonas de mar de toda España.

- Índice de actividad por horas (sol, luna, presión, viento, temperatura del agua y marea) con gráfica.
- 152 lugares, 63 cotos con enlace oficial para sacar el permiso, 62 tramos vedados y normas por región.
- 38 especies con temporada, técnicas y señuelos.
- Datos meteorológicos y marinos reales de [Open-Meteo](https://open-meteo.com/).
- Diario de capturas guardado en tu navegador.

Es una web estática: `index.html` + `js/` + `images/`. No necesita servidor ni compilación.

## Actualizar datos

```bash
node build/build-data.js    # regenera js/data.js desde research/
node build/fetch-lures.js  # fotos de los tipos de señuelo
node build/fetch-images.js  # fotos de Wikimedia Commons y sus créditos
```

## Anuncios y página legal

Se configuran en `js/site.js` (titular, email, código de AdSense y bloque). Con `?anuncios=prueba` se ven los huecos. `node build/dist.js` añade el código de Google y `ads.txt`. Con anuncios, Open-Meteo exige un plan comercial.

## Aviso

El índice es orientativo. Antes de pescar, consulta la normativa vigente de cada comunidad autónoma, ten tu licencia en regla y el permiso del coto si hace falta.

## Créditos de las fotos

Las fotos son de Wikimedia Commons con licencias libres (CC BY, CC BY-SA, CC0 o dominio público). El autor y la licencia de cada una aparecen en la web (sección «Cuándo pican» → fuentes) y en `js/credits.json`.

## Modo sin conexión

`node build/dist.js` genera `dist/sw.js` a partir de `build/sw.js`. Cada cambio publicado crea una versión nueva, que los móviles descargan y activan solos. La última previsión se guarda en el dispositivo. Para probarlo: `node build/dist.js && node build/serve.js dist 8766`. Para retirarlo de todos los móviles: `node build/dist.js --sin-offline` y publicar.

## Fotos

Al añadir o cambiar fotos de `images/`, ejecuta `python build/photos.py` para crear sus versiones pequeñas (`mini` y `media`). Si falta alguna, `node build/dist.js` avisa y no genera la web.

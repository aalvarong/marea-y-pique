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
node build/fetch-live.js    # copia de respaldo de los datos meteo en js/live.json
node build/fetch-lures.js  # fotos de los tipos de señuelo
node build/fetch-images.js  # fotos de Wikimedia Commons y sus créditos
```

## Aviso

El índice es orientativo. Antes de pescar, consulta la normativa vigente de cada comunidad autónoma, ten tu licencia en regla y el permiso del coto si hace falta.

## Créditos de las fotos

Las fotos son de Wikimedia Commons con licencias libres (CC BY, CC BY-SA, CC0 o dominio público). El autor y la licencia de cada una aparecen en la web (sección «Cuándo pican» → fuentes) y en `js/credits.json`.

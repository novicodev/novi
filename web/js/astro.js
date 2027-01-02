/**
 * El cielo de la fecha: dónde están el sol, la luna y las estrellas. Fórmulas
 * cortas (Meeus), con error de minutos de arco: de sobra para un dibujo.
 * Las horas son de Colombia y se cuentan desde la medianoche con que empieza el
 * día de la boda: 16.5 son las 4:30 de la tarde, -4 las 8 de la noche anterior.
 */
const G = Math.PI / 180, LONGITUD = -75.6, UTC = 5;
/** Días desde el mediodía del 1 de enero de 2000. */
export const dias = (fecha        , hora        ) => { const [a, m, d] = fecha.slice(0, 10).split("-").map(Number); return (Date.UTC(a, m - 1, d) + (hora + UTC) * 3.6e6) / 8.64e7 - 10957.5; };
/** Ángulo del cielo: la ascensión recta que pasa por el meridiano. */
export const sideral = (n        ) => ((280.46062 + 360.98564737 * n + LONGITUD) % 360) * G;
const ecuador = (lon        , lat        , e = 23.439 * G) => ({ ra: Math.atan2(Math.sin(lon) * Math.cos(e) - Math.tan(lat) * Math.sin(e), Math.cos(lon)), de: Math.asin(Math.sin(lat) * Math.cos(e) + Math.cos(lat) * Math.sin(e) * Math.sin(lon)) });
const eclipticaSol = (n        ) => { const g = (357.529 + 0.98560028 * n) * G; return (280.459 + 0.98564736 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * G; };
export const sol = (n        ) => { const { ra, de } = ecuador(eclipticaSol(n), 0), h = sideral(n) - ra; return { h: Math.atan2(Math.sin(h), Math.cos(h)), de }; };
/** De 0 a 1: 0 es luna nueva, 0.5 llena. */
export function fase(n        ) {
  const L = 218.316 + 13.176396 * n, M = (134.963 + 13.064993 * n) * G, D = (297.85 + 12.190749 * n) * G, S = (357.529 + 0.98560028 * n) * G;
  const lon = (L + 6.289 * Math.sin(M) - 1.274 * Math.sin(M - 2 * D) + 0.658 * Math.sin(2 * D) - 0.186 * Math.sin(S) + 0.214 * Math.sin(2 * M)) * G, v = (lon - eclipticaSol(n)) / (2 * Math.PI);
  return v - Math.floor(v);
}
/** Cómo estará la luna, en palabras. */
export function luna(f        ) {
  const k = (1 - Math.cos(f * 2 * Math.PI)) / 2;
  if (k < 0.03) return "Esa noche el cielo será solo de estrellas";
  if (k > 0.985) return "Esa noche habrá luna llena";
  if (k > 0.88) return "Esa noche la luna estará casi llena";
  if (k > 0.4 && k < 0.6) return f < 0.5 ? "Esa noche habrá media luna, creciendo" : "Esa noche habrá media luna, menguando";
  return f < 0.5 ? "Esa noche habrá luna creciente" : "Esa noche habrá luna menguante";
}

# Revisión visual — Ritual dorado

Comparación de la fuente histórica aprobada y la demo en 390 × 844 y 1440 × 900. Las capturas públicas incluidas con la entrega deben ser de la demo. La fuente contiene identidad privada y no se copia como evidencia.

## Fidelidad de composición

- La demo conserva el orden reconocible: portada teatral, relato/invitación, fecha y contador, lugar, detalles y cierre. También conserva la alternancia entre fondos de noche y de luz, la apertura centrada, los paneles de lugar/detalles y el remate con navegación.
- La portada mantiene escala tipográfica amplia y un gesto ornamental de marco. El contador, los bloques informativos, las transiciones por revelado y la cadencia del desplazamiento permanecen en el mismo recorrido.
- El bloque del lugar conserva la composición partida y su peso visual; reemplaza el mapa activo por una ilustración de portal original y una nota de ubicación ficticia.

## Diferencias intencionales

- Se sustituyeron todos los recursos heredados sin procedencia/licencia comercial demostrable por un portal geométrico vectorial original de Novi. Se excluyeron retratos, formas y decoraciones asociadas a terceros.
- Se aplicó el fixture `alma-xv-v1` a título, familia, fecha, hora, lugar, ciudad, metadatos y aviso de demostración.
- El mapa e indicaciones se reemplazaron por ubicación de muestra sin interacción externa.
- El RSVP se convirtió en CTA comercial y enlace de regreso a la familia. Se eliminaron inputs, captura/envío, música y otras acciones reales.
- Los apartados de vestimenta y regalos se retiraron porque sus valores no existen en el fixture; la sección mantiene su lugar en la secuencia como presentación de la gramática visual.
- La paleta conserva azul y oro, con un vocabulario propio de arquitectura ceremonial y arcos. No adopta luna, neblina o cielo estrellado como foco visual.

## Comprobación pendiente

- [x] Capturas de página completa revisadas a 390 px y 1440 px y guardadas como `390px.png` y `1440px.png`. Se recorrió cada página antes de capturarla para activar los revelados por scroll.
- [x] Ancho de documento igual al viewport (390/390 y 1440/1440), seis secciones visibles al recorrer la página, contador activo, CTA y regreso con destinos correctos.
- [x] El bloque del relato vuelve a su composición centrada; fecha, ubicación y detalles conservan el orden y la disposición de la fuente. El panel ilustrado mantiene el espacio y proporción del mapa retirado.
- [x] Las recargas de demo pidieron el host local y `fonts.googleapis.com` / `fonts.gstatic.com`. No hubo solicitudes a mapas, formularios, RSVP, analítica ni otros endpoints. La fuente histórica se abrió en una copia temporal; su solicitud a `www.google.com` (mapa) se bloqueó durante la comparación.
- [x] DOM de la demo sin formularios, campos, iframes, audio ni video. El SVG creado para esta demo se inspeccionó visualmente; no se conservan fotos ni medios históricos.
- [x] Con `prefers-reduced-motion: reduce`, las seis secciones aparecen sin scroll reveal y las animaciones decorativas quedan desactivadas; no hubo solicitudes fallidas.
- [ ] Revisión humana de retirada de propiedad intelectual, requisito expreso del Issue. Sigue pendiente y bloquea cierre/publicación.

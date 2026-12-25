[App-Sim](../README.md) / 09

# Verificación del software y validación del instrumento

La verificación comprueba que el programa aplique las reglas previstas. La validación de campo pregunta si las personas pueden usar esas reglas de forma consistente y si los datos resultantes representan el fenómeno de interés. Un flujo automatizado exitoso solo aporta evidencia sobre la primera cuestión.

## Pruebas reproducibles de D02

Seguí las [instrucciones de instalación y pruebas](../README.md). La [configuración de Playwright](../playwright.config.ts) ejecuta cada escenario de [flow.spec.ts](../tests/flow.spec.ts) en Chromium con ventanas de 390 × 844 y 1366 × 860 píxeles. El reloj se fija en hora argentina. Las pruebas abren el archivo compilado en contextos independientes.

| Escenario | Qué comprueba | Requisitos |
| --- | --- | --- |
| Pase, acuse y H2 con carga posterior | Ausencia en la bandeja de otro perfil, espera abierta tras H1, rechazo de las 09:59 y de las 10:01 para el receptor del pase de las 10:02, demora de 25 min, cuatro eventos y recuperación al recargar | RF01–RF03 |
| Duda, aclaración y cierre | Marca de duplicado, retiro de la marca y conservación del cierre parcial | RF04–RF05 |
| Alta y atención en un paso | Dos eventos y confirmación obligatoria para registrar cero minutos | RF01, RF03 |
| Cierre incompatible | Rechazo de cero pedidos para un perfil que ya recibió consultas ese día | RF05 |
| Atención sin hora | Exige motivo, conserva H2 y su día al recargar y omite la duración | RF03, RF06 |
| Arribo sin hora con pase | Rechaza una fecha futura, conserva el día original y no inventa una demora | RF01–RF03, RF06 |
| Cambio de día | De 23:55 a 00:10 del día siguiente se muestran 15 minutos antes y después de guardar | RF01, RF03 |

**Resultado del ensayo de D02.** Pasaron las 14 ejecuciones de los siete escenarios en dos tamaños de ventana. Falta probar teléfonos físicos, sesiones independientes y redes inestables.

## Pruebas pendientes antes de usar datos reales

| Ensayo | Evidencia que se espera obtener |
| --- | --- |
| Dos personas y dos equipos | El receptor encuentra el episodio correcto sin volver a escribirlo. Una cuenta ajena no puede leerlo ni modificarlo. |
| Envío interrumpido | La interfaz distingue un envío incierto. El reintento conserva un solo hecho y la bandeja correcta. |
| Corrección y duplicado | Una hora rectificada deja rastro. Dos fichas del mismo pedido conservan la relación y aportan un solo arribo. |
| Corte y cobertura | El instrumento diferencia censura, pérdida de seguimiento y atención sin hora fiable. Un tramo sin revisar no produce un cero. |
| Exportación | Al reconstruir el ejemplo de derivación se recuperan una ficha, cuatro eventos y 25 minutos, sin identificadores personales. |

## Ensayo de uso con participantes

1. Presentar los mismos casos ficticios a distintos participantes. Incluir un clic aislado, una pregunta de precio, un saludo, una aclaración necesaria y una búsqueda que cambia de canal. Comparar qué clasificó cada uno como arribo y H2 antes de explicar las diferencias.
2. Probar recorridos directos y derivados en los teléfonos disponibles. Cronometrar alta, búsqueda de la ficha, pase y registro de H2. Sumar el trabajo manual de todas las personas por episodio. Excluir la espera comercial y medir el cierre diario por separado.
3. Informar para cada recorrido cuántos episodios requirieron menos de 60 segundos sobre el total ensayado. Registrar errores, ayudas necesarias y casos que no pudieron completarse. La meta es propuesta y aún no se verificó.
4. Durante el piloto autorizado, contrastar las fichas con una revisión independiente de los canales en franjas preseleccionadas. Evaluar omisiones, duplicados y clasificación de H2 con los registros previos a las correcciones.

Si el destinatario confunde fichas, aparecen duplicados, se exponen casos ajenos o el esfuerzo resulta excesivo, corregir el mecanismo y repetir el ensayo con datos ficticios. Una prueba de interfaz por sí sola no habilita el piloto.

[Volver al proyecto](../README.md) · [Revisar la decisión de diseño](adr/001-aplicacion-web.md)

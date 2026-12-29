[App-Sim](../README.md) / 09

# Verificación del software y validación del instrumento

La verificación comprueba que el programa aplique las reglas previstas. La validación de campo pregunta si las personas pueden usar esas reglas de forma consistente y si los datos resultantes representan el fenómeno de interés. Un flujo automatizado exitoso solo aporta evidencia sobre la primera cuestión.

## Pruebas reproducibles de D02

Seguí las [instrucciones de instalación y pruebas](../README.md). La [configuración de Playwright](../playwright.config.ts) ejecuta cada escenario de [flow.spec.ts](../tests/flow.spec.ts), [seguimiento.spec.ts](../tests/seguimiento.spec.ts), [captura.spec.ts](../tests/captura.spec.ts), [estudio.spec.ts](../tests/estudio.spec.ts) y las frases de [interpret.spec.ts](../tests/interpret.spec.ts) en Chromium con ventanas de 390 × 844 y 1366 × 860 píxeles. El reloj se fija en hora argentina. Las pruebas abren el archivo compilado en contextos independientes.

| Escenario | Qué comprueba | Requisitos |
| --- | --- | --- |
| Pase, acuse y H2 con carga posterior | Ausencia en la bandeja de otro perfil, espera abierta tras H1, rechazo de las 09:59 y de las 10:01 para el receptor del pase de las 10:02, demora de 25 min, cuatro eventos y recuperación al recargar | RF01–RF03 |
| Duda, aclaración y cierre | Marca de duplicado, retiro de la marca y conservación del cierre parcial | RF04–RF05 |
| Alta y atención en un paso | Rechazo de un alta sin hora, dos eventos y confirmación obligatoria para registrar cero minutos | RF01, RF03 |
| Cierre con diferencia | Se guarda un conteo menor que lo cargado. Una carga posterior no cambia lo declarado y el cierre corregido conserva el anterior | RF05 |
| Conteo y controles | Días anteriores, faltantes y comprobación de pendientes | RF05, RF06 |
| Chat ajeno, dos pedidos y charla personal | Un chat de otra consulta no se suma a la ficha abierta. Dos pedidos dan 15 y 23 min. Una charla no obliga a cargar nada | RF11 |
| Unión, exportación y aviso | Una consulta derivada entre teléfonos cuenta una vez y mide 25 min. El archivo no lleva señas y repetirlo no duplica. Separar después de unir vale en cualquier orden. Dos horas de respuesta no producen demora hasta elegir una. Los ejemplos no se unen con otros | RF07, RF08 |
| Dos personas a la misma hora | Dos pedidos de las 09:16 son dos consultas sin aviso. Repetir el mismo chat se reconoce y no agrega nada | RF06, RF09 |
| Hora ilegible | Se pide solo esa hora frente al recorte. Una imagen rota no descarta la otra y ninguna se guarda | RF11 |
| Registro ilegible | Se conserva una copia antes de empezar de nuevo | RN02 |
| Atención sin hora | Exige motivo, conserva H2 y su día al recargar y omite la duración | RF03, RF06 |
| Arribo sin hora con pase | Rechaza una fecha futura, conserva el día original y no inventa una demora | RF01–RF03, RF06 |
| Cambio de día | De 23:55 a 00:10 del día siguiente se muestran 15 minutos antes y después de guardar. El día de respuesta es obligatorio | RF01, RF03 |
| Saludo y respuesta desde la lista | El saludo conserva la espera. La respuesta posterior mide 25 min sobre la misma ficha | RF01, RF03 |
| Carga seguida y borrador | Corregir reemplaza la ficha sin duplicarla, se avisa un posible duplicado y el borrador sobrevive a recargar | RF01, RF04, RF06 |
| Nota de texto | Propone sin guardar, exige lo que falta y mide 575 min entre las 23:40 y las 09:15 | RF01, RF03 |
| Ciclo completo | Novedades, cierre y reapertura con un arribo, una H2 y 15 min | RF10 |
| Pases antes y después de H2 | Dos pases, 35 min y aviso de quien derivó sin otra ficha | RF02, RF10 |
| Varios días | Lo pendiente no se cierra solo y una respondida se retoma al otro día | RF06, RF10 |
| Consultas parecidas y cambio de canal | Se distinguen por hora o seña. Se continúa o se une sin sumar arribos | RF06, RF09 |
| Correcciones | De 25 a 30 min con valor anterior, H2 que pasa a saludo y anulación visible | RF04 |
| Novedad en una frase | Conserva H2, pide las horas que faltan y no cambia nada antes de elegir ficha | RF10 |
| Datos anteriores | Registros y borradores previos se abren sin cambios, en su propia lista | RN02 |
| Lectura de frases | Horas, días, canales y acciones. Importes ignorados y ambigüedades vacías | RF01, RF03 |
| Chat, lote y planilla | Un chat propone 18 min sin conservar mensajes y continúa una ficha existente. Solo se guardan las marcadas. Una fila del CRM entra sin marcar | RF11 |
| Hora aproximada | Se confirma con un toque y no produce duración | RF06, RF11 |
| Captura y contenido compartido | Lee capturas inventadas sin pedidos a otros servidores, con cualquier color de burbuja. Sin dos columnas pide confirmar quién escribió. No da por pendiente lo que no se ve. Recibe texto compartido y abre sin conexión | RF11 |

**Resultado del ensayo de D02.** Pasaron las 176 ejecuciones: 88 pruebas en dos tamaños de ventana.

**Lectura de capturas.** Se midió con 118 capturas inventadas: Android, iPhone y Web, modo claro y oscuro, burbujas de otros colores, fondos dibujados o con foto, letra grande y chica, JPEG, recortes, citas, fotos y audios. De 705 mensajes, 664 horas se leyeron exactas, 39 quedaron para confirmar, 2 mensajes con foto no se identificaron y ninguna hora incorrecta se dio por segura. En 70 de esas capturas se midió también la propuesta de llegada y respuesta: 60 correctas, 10 con una pregunta y ninguna errónea sin avisar. La versión anterior erraba 37 sin avisar. Las capturas las generó el mismo equipo que ajustó el lector. No es una estimación para teléfonos reales: falta ensayarlo con capturas ficticias tomadas en ellos.

**Lectura de conversaciones.** Se midió con 130 conversaciones inventadas en cuatro grupos. Los dos últimos se escribieron con las reglas ya cerradas y se midieron una sola vez antes de corregir. En el tercero (36) hubo 5 respuestas erróneas sin avisar, contra 9 de la versión anterior, y se corrigieron las causas. En el cuarto (24) hubo 0 contra 10, con una pregunta en 8 casos. Con mensajes reales hay que esperar errores: por eso todo se revisa antes de guardar.

**Quién consulta, dos pedidos y mensajes ajenos.** Un quinto grupo de 12 conversaciones se escribió con las reglas cerradas y se midió una vez: 10 dieron lo esperado. Las otras dos, el reclamo de un inquilino y el mensaje de un proveedor, se proponían como consulta sin preguntar. Ahora se preguntan. Son pocos casos inventados y no estiman la precisión con chats reales.

Falta probar teléfonos físicos, sesiones independientes y redes inestables.

**Negaciones y suposiciones.** Dos grupos de respuestas como «todavía no me confirmaron» se midieron una vez antes de corregir. En el primero (20) salieron bien 11, con 6 respuestas falsas sin avisar. En el segundo (16), 11, con 2 sin avisar. Se corrigieron las causas, pero siempre habrá frases nuevas: la cita queda a la vista antes de guardar.

## Pruebas pendientes antes de usar datos reales

| Ensayo | Evidencia que se espera obtener |
| --- | --- |
| Dos personas y dos equipos | El receptor encuentra el episodio correcto sin volver a escribirlo. Una cuenta ajena no puede leerlo ni modificarlo. |
| Envío interrumpido | La interfaz distingue un envío incierto. El reintento conserva un solo hecho y la bandeja correcta. |
| Corrección y duplicado | Una hora rectificada deja rastro. Dos fichas del mismo pedido conservan la relación y aportan un solo arribo. |
| Corte y cobertura | El instrumento diferencia censura, pérdida de seguimiento y atención sin hora fiable. Un tramo sin revisar no produce un cero. |
| Exportación | Con archivos de teléfonos reales, el ejemplo de derivación da una ficha, cuatro eventos y 25 minutos, sin identificadores personales. |

## Ensayo de uso con participantes

1. Presentar los mismos casos ficticios a distintos participantes. Incluir un clic aislado, una pregunta de precio, un saludo, una aclaración necesaria y una búsqueda que cambia de canal. Comparar qué clasificó cada uno como arribo y H2 antes de explicar las diferencias.
2. Probar recorridos directos y derivados en los teléfonos disponibles. Cronometrar alta, búsqueda de la ficha, pase y registro de H2. Sumar el trabajo manual de todas las personas por episodio. Excluir la espera comercial y medir el cierre diario por separado.
3. Informar para cada recorrido cuántos episodios requirieron menos de 60 segundos sobre el total ensayado. Registrar errores, ayudas necesarias y casos que no pudieron completarse. La meta es propuesta y aún no se verificó.
4. Durante el piloto autorizado, contrastar las fichas con una revisión independiente de los canales en franjas preseleccionadas. Evaluar omisiones, duplicados y clasificación de H2 con los registros previos a las correcciones.

Si el destinatario confunde fichas, aparecen duplicados, se exponen casos ajenos o el esfuerzo resulta excesivo, corregir el mecanismo y repetir el ensayo con datos ficticios. Una prueba de interfaz por sí sola no habilita el piloto.

[Volver al proyecto](../README.md) · [Revisar la decisión de diseño](adr/001-aplicacion-web.md)

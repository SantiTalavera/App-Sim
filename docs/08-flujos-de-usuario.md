[App-Sim](../README.md) / 08

# Cómo probar el flujo de atención

Usá la [versión local](../README.md) con datos ficticios. Para repetir la demostración en la misma pestaña, abrí **Cómo probar**, elegí **Reiniciar demo** y confirmá con **Restaurar ejemplos**. Esta acción reemplaza los cambios locales por los ejemplos iniciales.

## Recorrido con derivación

Elegí una fecha pasada para que la aplicación acepte todas las horas del ejemplo. En la prueba automatizada el reloj marca las 11:00. Si lo hacés manualmente, la carga mostrará la hora de tu sesión.

| Paso | Acción | Qué deberías observar |
| --- | --- | --- |
| 1 | En **Oficina**, elegí **Nueva** o **Nueva consulta**. Indicá WhatsApp oficina, `1000`, alquiler y que todavía no respondieron. Guardá. | La ficha queda sin respuesta. Después de reiniciar, el primer código nuevo es `AS-053`. |
| 2 | En la ficha elegí **Derivar**, seleccioná **Asesor R07** e indicá `1002`. Marcá el aviso al interesado y confirmá el pase. | La ficha sale de la bandeja de Oficina. Quedan registrados el acuse y el pase. |
| 3 | Cambiá el perfil a **Asesor R07**. Buscá el código en **Sin respuesta**. | La ficha mantiene el arribo de las 10:00. El aviso aún no produjo H2. |
| 4 | Tocá **Ya respondí** en la lista o en la ficha y elegí **Con botones**. Elegí **Dar información**, WhatsApp asesor y `1025`. Guardá. | En **Respondidas** aparecen cuatro eventos y una demora de **25 min**. |

[Abrir la bandeja](img/bandeja.png) · [Ver el pase](img/pase.png) · [Inspeccionar el historial](img/historial.png)

## Cómo elegir el recorrido

```mermaid
flowchart TD
    A["Pedido verificable"] --> B{"¿Continúa una búsqueda?"}
    B -->|Sí| C["Recuperar ficha"]
    B -->|No| D["Abrir ficha"]
    B -->|Incierto| R["Marcar para revisión"]
    C --> E{"¿Hubo atención efectiva?"}
    D --> E
    E -->|Sí| H["Registrar H2 una vez"]
    E -->|No| P{"¿Cambia el responsable?"}
    P -->|Sí| F["Derivar con el mismo código"]
    F --> G["Mantener pendiente"]
    P -->|No| G
    G -->|Al atender| H
```

**Atención directa.** Si la misma persona recibe y responde, en el alta respondé **Sí** a **¿Ya le respondieron?**. Indicá la primera acción, el canal y el momento real. Si el pedido llegó otro día, el día de la respuesta se pregunta. El sistema guarda dos hechos. Si ambos ocurrieron en el mismo minuto y se conoce el orden, confirmá la coincidencia antes de guardar cero minutos. Si el resultado sugerido no coincide con lo ocurrido, revisá ambas horas.

**Fecha sin hora.** Abrí una ficha pendiente, elegí **Ya respondí** e indicá la acción y el canal. Marcá **No sé la hora**, verificá el día y seleccioná el motivo de la falta de hora. La barra inferior indica que falta una hora. Al guardar, la ficha figura atendida y la demora queda sin calcular. También podés usar la opción al abrir un pedido. El pase todavía requiere hora. Si se desconoce incluso la fecha, queda pendiente la revisión con el titular.

**Solo un saludo o aviso.** Elegí **Solo saludar o avisar**. Se conserva la hora del saludo y la consulta sigue pendiente.

**Varias consultas seguidas.** **Guardar y cargar otra** repite el canal y el día, y deja vacía la hora. **Corregir** reabre la última carga. Si cerrás a mitad de camino o cambiás de aplicación, **Nueva** recupera lo que habías empezado.

**Texto, chat o captura.** Escribí una frase, usá el micrófono del teclado, pegá mensajes copiados o elegí una captura. **Leer** propone los datos y pregunta lo que falta. Pegar un chat lo lee al instante. Una hora aproximada se confirma con un toque y nunca genera una demora. Nada se guarda hasta confirmar.

**Conversación.** Un resumen muestra la llegada, la primera respuesta concreta y la frase de cada una. Si está bien, guardá. Para cambiarlas, abrí **Ver la conversación o corregir** y tocá otro mensaje. Los saludos, los mensajes automáticos, las disculpas y los avisos de derivación se saltean. Si un mensaje no se entiende, se muestra y se pregunta si ya empezó a resolver el pedido. Si la conversación viene de antes, se pregunta si ese fue el primer pedido. Al tocar un mensaje también se puede corregir quién lo escribió. En WhatsApp Web conviene copiar los mensajes y pegarlos: las horas llegan exactas. Si el pedido ya estaba cargado, elegí la ficha sugerida para sumar solo lo nuevo.

**Un chat de otra consulta.** Abrí `AS-052`, tocá **Ya respondí** y pegá un chat que empezó a otra hora. La app avisa que no parece de esa ficha y ofrece cargarlo como consulta nueva.

**Dos pedidos en un chat.** Si más adelante aparece un pedido distinto, la app pregunta si es otra consulta. Con **Es otra consulta** se guardan dos fichas, cada una con su demora. En una charla personal, **No cargar nada** cierra sin guardar.

**Derivar a otro teléfono.** Después de derivar tocá **Avisarle** y mandá el aviso. Quien lo recibe lo pega en App-Sim y obtiene la misma ficha con su llegada original.

**Varias juntas.** `10:15 alquiler, respondí 10:30. 11:20 venta, pendiente.` abre una lista. Solo se guardan las marcadas. Las filas de una planilla llegan sin marcar, porque pueden ser solo un clic.

**Atención previa al pase.** Si al asesor le figura un pase a las 10:02 e intenta registrar su atención a las 10:01, el formulario pide revisar la secuencia. Si quien atendió fue la oficina antes de derivar, conservá esa evidencia y marcá la duda.

**Duda.** En una ficha elegí **Marcar duda** y seleccioná **Posible duplicado**. La ficha sigue en su bandeja y se agrupa en **para revisar**. En **Revisar duda** indicá si está aclarada o si es la misma que otra. En ese caso queda unida a la que llegó primero y deja de sumar un arribo. **No era la misma** la separa.

**Encontrar una consulta.** Escribí en el cuadro de búsqueda la hora del primer mensaje (`1012`), el código (`54`), la seña, la zona o el inmueble. Busca en todas las bandejas, también en lo que derivaste. Al cargar una nueva, la app sugiere fichas parecidas. Si es el mismo pedido, tocá la sugerencia y se registra como novedad.

**Seguimiento opcional.** En una consulta respondida tocá **Novedad**, elegí qué pasó y **Fue ahora, guardar**, o indicá la hora. **Terminó la atención** pide un resultado general. **Retomar** la reabre sin cambiar el arribo ni la primera atención.

**Contar una novedad.** Escribí `el del departamento respondió 1530` en el cuadro de búsqueda y elegí la ficha. Dentro de una ficha, usá **Texto, chat o captura**. Una fecha futura, como la de una visita, no se toma como hora del hecho.

**Corregir.** El lápiz junto a cada hecho cambia hora, canal o clasificación. Si una respuesta era solo un saludo, elegí **Solo saludar o avisar** y la consulta vuelve a quedar por responder. **Anular** sirve para un hecho cargado en la consulta equivocada. El valor anterior queda a la vista.

**Cierre.** En **Jornada** indicá si pudiste revisar tus canales y cuántas consultas contaste. La app lo compara con lo cargado y avisa cuántas faltan. Un número menor que el cargado no se acepta. Los días sin cierre de la última semana aparecen en la bandeja. Marcá **Me fijé** si comprobaste que lo pendiente sigue igual.

**Datos del estudio.** Desde el cierre, **Enviar los datos al equipo** abre la salida. Para ensayar la unión, desplegá la sección del equipo y elegí dos archivos.

El cambio de perfil ensaya el recorrido en un solo navegador. El control de acceso real se comprobará con cuentas independientes.

[Ver pruebas y criterios de validación →](09-validacion.md)

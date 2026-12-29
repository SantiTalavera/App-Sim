[App-Sim](../README.md) / 04

# Protocolo de medición propuesto

El piloto busca evaluar si se pueden observar episodios completos con una carga razonable. Las fechas, los participantes voluntarios, las cuentas, el seguimiento adicional, los permisos y la conservación de los datos requieren acuerdo previo. Mientras tanto, el prototipo se usa exclusivamente con ejemplos ficticios.

## Ventana y población

Se propone incorporar pedidos nuevos durante **siete días consecutivos**, desde el lunes a las 00:00 inclusive hasta el lunes siguiente a las 00:00 exclusive, en hora argentina. La hora del pedido decide su inclusión aunque se registre más tarde. Se prevén otras 48 horas para seguir los casos abiertos, con corte común el miércoles a las 00:00.

Un pedido del domingo a las 23:55 atendido el lunes a las 00:10 aporta 15 minutos. Un pedido nuevo del segundo lunes a las 00:00 ya queda fuera. La extensión es común a la cohorte, por lo que cada episodio dispone de un tiempo de seguimiento distinto.

Saberse observado puede cambiar la forma de responder, sobre todo al comienzo. Se propone una semana previa de práctica, que se analiza aparte y no se mezcla con la ventana. La aplicación no muestra un cronómetro en marcha ni compara personas.

Se priorizan los pedidos por WhatsApp de los asesores y por portales en publicaciones bajo observación. La cuenta institucional, las llamadas y los mensajes privados de redes se incluyen cuando su titular participa y puede verificar el canal. El correo independiente queda fuera. Se contemplan pedidos fuera del horario de oficina.

## Recorrido de una consulta

1. **Quien recibe** comprueba si se comunicó una necesidad. Una pregunta de precio cuenta aunque el interesado no vuelva a escribir. Un clic aislado, una reacción o una llamada perdida sin solicitud verificable quedan como señales.
2. **Quien abre la ficha** identifica si la necesidad es nueva. Si continúa, recupera el código existente. Si hay duda sobre el inicio o la identidad, marca el caso para revisión. Registra el canal y el instante del primer pedido, junto con la fuente y la precisión disponibles.
3. **Quien deriva** conserva el código y registra destino y momento del pase. Si avisó al interesado, puede registrar el acuse. Si la oficina ya comenzó a resolver el pedido, se registra allí H2.
4. **Quien atiende** identifica la primera acción efectiva y registra cuándo ocurrió y por qué canal. En llamadas, el historial puede ubicar el contacto, pero la persona debe distinguir cuándo empezó la gestión.
5. **El titular de cada cuenta** revisa al cierre qué períodos pudo comprobar y qué episodios siguen abiertos. El equipo concilia las fuentes y revisa las discrepancias con el titular.

Un pase desde fuera de la población observada no crea un nuevo arribo. Si el pedido empezó dentro y luego salió del alcance, se conserva el arribo. Si se pierde visibilidad de la atención, se documenta la pérdida de seguimiento.

## Cobertura, disponibilidad y cierre

El horario habitual de una persona, su disponibilidad efectiva y el período que pudo verificar son tres datos distintos. Una visita puede impedir una respuesta inmediata aunque luego se revise todo el historial. Una campaña puede modificar la demanda sin cambiar la cobertura. Se propone anotar eventos comunes una vez y confirmar las excepciones relevantes por participante.

| Evidencia al cierre | Tratamiento |
| --- | --- |
| Tramo revisado completo, sin pedidos | Se puede informar cero. |
| Solo parte del canal revisada | Delimitar los tramos comprobados y evitar intervalos que crucen huecos. |
| H2 confirmado, hora incierta | Conservar la atención y dejar vacía la demora exacta. |
| Ausencia de H2 comprobada de forma continua hasta el corte | Registrar censura a derecha y calcular la cota si se conoce el arribo. |
| Seguimiento interrumpido o incierto | Conservar la última evidencia sin atribuir censura automáticamente. |

Por ejemplo, si un pedido llegó el domingo a las 22:00 y se verificó la ausencia de H2 hasta el miércoles a las 00:00, la cota es 50 horas. Registrar 50 horas como si fueran una respuesta observada sesgaría la medición.

**Conteo independiente.** En el cierre, cada titular cuenta primero en sus canales y recién después ve cuántas consultas cargó. La diferencia pide una revisión y no prueba una omisión: puede haber una repetida, una de otro día o un error al contar. Quedan guardados el número declarado, lo cargado en ese momento y los cierres corregidos. Las consultas derivadas las cuenta quien las recibió primero. El resultado vale para esa cuenta y ese día, no para toda la inmobiliaria. Un día sin cierre no equivale a cero. Si quien cuenta es quien cargó, puede repetir el mismo olvido, por lo que sigue haciendo falta la revisión de otra persona en franjas elegidas de antemano.

**Pendientes.** «Me fijé y sigue así» agrega un control con su hora. Solo ese control permite calcular una cota. Una ficha que nadie volvió a mirar queda como «sin respuesta registrada».

## Control y resguardo

Seleccionar franjas de revisión por participante y canal antes de comenzar. El titular reconstruye primero los pedidos del canal y luego los compara con el registro. Conservar el resultado previo a las correcciones para estimar omisiones y duplicaciones. Cada modificación debe preservar valor anterior, motivo, responsable y evidencia.

Ante un envío incierto, comprobar si el evento existe antes de reintentar. Si es necesario, recuperar la hora desde el canal original. La herramienta compartida deberá permitir el reintento seguro. La versión local une archivos repetidos sin duplicar, pero todavía no envía datos a un servidor.

La correspondencia entre identidades y códigos quedará restringida a la organización. La base de análisis seudonimizada excluirá mensajes, direcciones exactas y datos de contacto. La existencia de una tabla de correspondencias impide tratar esos códigos como garantía de anonimato.

**Base del protocolo.** C01 a C07. El [alcance implementado](06-requerimientos.md) cubre solo una parte del procedimiento.

[Consultar el diccionario →](05-diccionario-de-datos.md)

[App-Sim](../README.md) / 02

# Modelo conceptual de la primera atención

La entidad que sigue el estudio es el **episodio de consulta**. Una persona puede preguntar por dos necesidades independientes en el mismo chat. También puede continuar la misma búsqueda al día siguiente, por otro canal o con otro asesor. La continuidad de la necesidad determina la identidad del episodio.

## Qué mueve el reloj

| Hecho | Criterio operacional | Efecto |
| --- | --- | --- |
| Señal | Clic sin mensaje, alerta interna o llamada perdida sin pedido comprobado | Por sí sola no inicia el episodio. |
| Arribo | Primer pedido verificable, incluso si solo pregunta el precio | Abre la espera una vez. |
| Automatización | Confirmación automática de recepción | Mantiene abierta la espera. |
| H1 | Primera comunicación humana, por ejemplo «Te voy a derivar» | Si solo acusa recibo, continúa la espera. |
| Derivación | La responsabilidad pasa a otra cuenta | Conserva la ficha y el instante de arribo. |
| H2 | Una persona informa algo pertinente, pide una aclaración necesaria o inicia una gestión concreta | Termina la medición principal. |

Si la primera intervención humana ya resuelve parte del pedido, H1 y H2 coinciden. Basta registrar H2. La oficina también puede producirlo. «¿En qué zona buscás?» califica cuando esa información es necesaria para avanzar. Un saludo genérico carece de ese efecto.

## Después de H2

El seguimiento posterior es **opcional y exploratorio**. Un episodio con arribo y H2 está completo para el estudio aunque nadie registre otra cosa. Las novedades son hitos que alguien eligió anotar, no una lista de mensajes. La diferencia entre H2 y la última novedad **no mide duración de servicio**, trabajo efectivo ni ocupación de una persona.

Terminar una consulta exige una acción explícita. El paso de los días no la cierra. «Desistió y lo dijo» requiere que el interesado lo haya expresado. «Sin más noticias» describe ausencia de interacción observada. La pérdida de seguimiento se marca como duda, y el corte del período se aplica en el análisis. Si el mismo pedido continúa, la ficha se retoma con su arribo y su H2 originales.

**Cuestión abierta.** Falta acordar con la organización cuándo una búsqueda que se retoma semanas después sigue siendo el mismo episodio. Mientras tanto decide quien atiende, y la duda se puede marcar.

**Cuestión abierta.** Falta acordar si «lo consulto con el propietario y te aviso» ya es una gestión concreta (H2) o todavía es una promesa. Lo mismo ocurre con una llamada perdida nuestra o un audio que no se puede leer. La aplicación no lo decide: muestra el mensaje y pregunta a quien registra. Conviene fijar un criterio común antes del piloto para que todos contesten igual.

**Cuestión abierta.** Falta acordar si el reclamo de un inquilino actual, un pago o el mensaje de un proveedor cuentan como consulta. También ocupan a las mismas personas. La aplicación pregunta antes de cargarlos.

## Representación mediante eventos discretos

| Componente | Interpretación para el estudio |
| --- | --- |
| Entidad y atributos | Episodio, canal de ingreso, operación, tipo y zona solicitados. |
| Recursos | Personas que reciben o atienden. La disponibilidad puede variar por visitas, reuniones u otras actividades. |
| Estado | Episodios abiertos, responsable actual y existencia de primera atención. Una marca de revisión expresa incertidumbre sobre los datos. |
| Eventos | Arribo, pase y primera atención cambian el estado observado. Un acuse aporta una marca intermedia. |
| Actividad y demora | Preparar una respuesta puede consumir tiempo antes del mensaje observable. El registro por sí solo no separa ese trabajo de la espera por disponibilidad. |
| Cola posible | Los pedidos pendientes pueden competir por la atención de una persona. La bandeja no demuestra que haya una sola cola, un único servidor ni disciplina FIFO. |

## Dos diferencias de tiempo con usos distintos

Para arribos ordenados en una misma población con cobertura continua, el intervalo es **Δᵢ = tᵢ − tᵢ₋₁**. Es candidato a entrada aleatoria. El primer arribo del tramo carece de intervalo anterior observado. No se unen los extremos de un hueco de cobertura ni se salta un pedido intermedio sin hora fiable.

Para el episodio *i*, la demora es **Tᵢ = t(H2ᵢ) − t(arriboᵢ)**, en minutos calendario. Si el modelo representa cómo se asignan y atienden los pedidos, esa demora surge como salida. Usar la misma demora observada como entrada para luego intentar explicarla introduciría circularidad.

| Hora del hecho | Evento ficticio | Efecto |
| --- | --- | --- |
| 10:00 | Llega el pedido A | Inicia la espera de A. |
| 10:02 | La oficina avisa y deriva A | Transcurrieron 2 minutos hasta el acuse. |
| 10:12 | Llega el pedido B, independiente | Entre los arribos de A y B pasan 12 minutos. |
| 10:25 | El asesor informa requisitos para A | La demora de A es de 25 minutos. |
| 11:00 | Se registra lo ocurrido | La carga tardía conserva los tiempos anteriores. |

La demora hasta H2 puede incluir recepción, derivación y elaboración de la respuesta. Identificarla con la espera en cola Wq exigiría demostrar que H2 marca el comienzo del servicio. Tampoco informa por sí sola la duración total de atención.

**Qué no alcanza a medir.** Los registros no informan cuánto trabajo exige una respuesta, qué otras tareas compiten ni cuántas personas están disponibles. Con estos datos no se puede calcular la utilización ni la capacidad de atención. La demora sirve para validar un modelo, y esas entradas requieren otra observación.

Quedan por justificar las entradas adicionales que requiera el modelo, por ejemplo la disponibilidad de recursos o el tiempo de preparación. Exponencialidad, arribos de Poisson, régimen estacionario y una estructura M/M/1 requerirían evidencia propia.

**Base metodológica.** Definiciones A02 a A07 y Guía 5 de Simulación de Eventos Discretos, aplicada a la identificación de entidades, recursos, estados y eventos.

[Continuar con las fuentes de datos →](03-analisis-de-datos.md)

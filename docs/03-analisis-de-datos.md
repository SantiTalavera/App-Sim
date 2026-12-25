[App-Sim](../README.md) / 03

# Qué permiten medir las fuentes disponibles

Antes de pedirles a los participantes que carguen información, se examinó qué datos ya existían. Se revisaron diez exportaciones nativas del CRM y las vistas que solo podían consultarse en pantalla. Se mantuvieron los mismos filtros de período, oficina y participantes para los reportes del período. El directorio histórico tiene un alcance temporal distinto.

La revisión encontró problemas en ambos sentidos. Un clic puede dejar una fila sin que exista un pedido. Una consulta directa al teléfono de un asesor puede existir sin dejar una fila. **El número de registros del CRM no permite establecer la cantidad total de consultas ni la proporción capturada.**

## Decisiones por fuente

| Fuente | Evidencia aprovechable | Límite y decisión |
| --- | --- | --- |
| Ingresos al CRM | Marca al minuto, publicación y procedencia cuando constan | Verificar si se comunicó un pedido y si ya existía el episodio. |
| Directorio de contactos | Posible relación entre registros de una misma persona | El estado actual y la fecha de actualización no reconstruyen el primer intercambio. |
| Asignaciones | Indicios sobre el responsable y el inmueble | El pase puede ser posterior al pedido. Una fecha sin hora no alcanza para calcular minutos. |
| Indicador de respuesta del CRM | Resumen de actividad registrada a partir de la asignación y bajo un calendario laboral | Cambian el origen del reloj, los actos admitidos y el tiempo computado. Una acción manual puede ser solo un acuse. |
| Pantallas e historiales | Evidencia para revisar ejemplos concretos | Sin exportación reproducible no se presupone cobertura sistemática. |
| Canal original y participante | Hora y significado del pedido o de la intervención | Verificar en origen, registrar categorías y evitar copiar conversaciones. |

La disponibilidad de duraciones varió entre participantes y tramos del relevamiento. Resumir solo los casos con duración informada puede sobrerrepresentar a quienes dejan más rastros en el sistema. Una duración ausente tampoco prueba que nadie haya atendido.

## Cómo vincular registros sin multiplicar consultas

Se ensayó el cruce de reportes mediante datos de contacto normalizados, fecha, origen y referencia de inmueble en un ámbito restringido. Hubo coincidencias únicas, múltiples candidatos y filas sin correspondencia. Una coincidencia única bajo esa regla sigue siendo una hipótesis sobre la identidad del hecho.

El procedimiento propuesto conserva los registros fuente por separado. Se vinculan al evento cuando hay evidencia suficiente, se mantienen las alternativas dudosas para revisión y se consolida una sola ficha principal por episodio. El código compartido durante el pase evita depender del cruce retrospectivo para recuperar el caso.

### Ejemplo ficticio

Una persona descubre una publicación en un portal y envía allí su pregunta. El sistema alerta por correo a la oficina y el asesor responde por WhatsApp.

| Dimensión | Valor del ejemplo |
| --- | --- |
| Origen de captación | Portal |
| Canal del arribo | Formulario del portal |
| Medio de notificación | Correo interno |
| Canal de H2 | WhatsApp del asesor |

Si el portal solo registró un clic y el primer mensaje se envió por WhatsApp, el arribo cambia a WhatsApp. El origen de captación puede seguir siendo el portal si se conoce.

## Consecuencia para el diseño

El registro complementario debe poder empezar sin esperar la exportación. Quien recibe y quien atiende aportan los eventos que conocen. La conciliación posterior puede enriquecer el episodio con atributos de publicación y detectar inconsistencias.

**Base metodológica.** Revisión de fuentes B01 a B06 y Guía 2 de Toma de Datos y Ajuste de Distribuciones, secciones 6.1 y 6.2. Los reportes son observación indirecta. El registro de los participantes puede introducir olvidos o modificar hábitos. La revisión de franjas desde el canal original permite investigar esas limitaciones.

[Continuar con el protocolo →](04-protocolo-de-medicion.md)

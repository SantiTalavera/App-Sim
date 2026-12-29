[App-Sim](../README.md) / 06

# Requerimientos y alcance del prototipo

La unidad de trabajo es una consulta que puede pasar por varias manos. La prueba central consiste en recuperar la misma ficha después de derivarla y medir desde el arribo original. Los identificadores de esta página permiten relacionar cada requisito con su verificación.

**Local** significa disponible con datos ficticios en un navegador. **Parcial** indica que solo se ensaya una parte del requisito. **Pendiente** requiere implementación o validación posterior.

## Funciones

| ID | Comportamiento esperado | Estado en D02 |
| --- | --- | --- |
| RF01 | Abrir una ficha con el canal y el momento del pedido. Distinguir hora real y hora de carga. | Local. Admite alta junto con H2, cargas seguidas y una nota de texto que se revisa antes de guardar. La hora nunca se completa sin una acción explícita. |
| RF02 | Pasar la misma ficha a otro responsable. El aviso opcional deja la espera abierta. | Local. Admite varios pases, también después de H2. Quien recibió o derivó puede encontrar la ficha y avisar que el interesado volvió a escribir. |
| RF03 | Registrar la primera acción efectiva, el canal y su hora. Mostrar la demora en el historial. | Local. Se admiten tres acciones. Se presenta la demora o se indica qué falta. El responsable actual debe revisar cualquier atención anterior al pase. |
| RF04 | Identificar dudas, conservar la ficha y resolverlas con trazabilidad. | Local. La duda no cambia la bandeja. Se corrigen hora, canal, clasificación y datos conservando valor anterior, autor, momento y motivo. El destino de un pase no se corrige: se deriva de nuevo o se marca una duda. |
| RF05 | Distinguir cero pedidos, cobertura parcial y falta de verificación. | Parcial. El cierre pide contar antes de mostrar lo cargado, guarda la diferencia y los cierres corregidos, admite los siete días anteriores y registra controles de lo pendiente. Faltan tramos por canal. |
| RF06 | Resolver duplicados, horas inciertas, pérdida de seguimiento y censura al corte. | Parcial. Al cargar se compara hora, inmueble, zona, seña y respuesta. Solo se pregunta si todo lo conocido coincide. Una coincidencia parcial se avisa sin frenar la carga. Arribo y H2 admiten fecha sin hora y motivo. Una ficha duplicada se une a la principal y se puede separar. La cota se calcula solo desde el último control. El corte común se aplica en el análisis. |
| RF09 | Reconocer y recuperar una consulta sin duplicarla. | Local. Seña opcional, búsqueda por código, hora, fecha o características, y sugerencias al cargar una nueva. |
| RF10 | Registrar de forma opcional qué pasó después de H2, terminar y retomar. | Local. Sin efecto sobre arribo ni H2. También desde una frase, con elección obligatoria de la ficha. |
| RF11 | Proponer una ficha desde un texto, un chat, una captura, un listado o una planilla. | Local. Nada se guarda sin revisión. Las capturas son experimentales. Lo que no se entiende se pregunta y no se toma como respuesta. Si el chat no corresponde a la ficha abierta, contiene otro pedido o no parece una consulta, también se pregunta. Una fila del CRM entra como señal sin marcar y con «Inicio dudoso». |
| RF07 | Recuperar un episodio compartido desde distintas cuentas y dispositivos autorizados. | Parcial. Una ficha derivada pasa a otro teléfono con un aviso que alguien envía. No hay sincronización ni control de acceso. |
| RF08 | Conciliar fuentes y exportar eventos y una vista analítica con una fila por episodio elegible. | Parcial. Une archivos de varios teléfonos, muestra las contradicciones para resolverlas y descarga consultas, hechos y cobertura. Falta vincular con Tokko. |

## Condiciones de calidad

| ID | Criterio de aceptación | Cómo comprobarlo |
| --- | --- | --- |
| RN01 · Usabilidad | Meta propuesta de menos de 60 segundos de trabajo manual total por episodio | Cronometrar recorridos directos y derivados en teléfonos físicos. Informar cuántos cumplen la meta sobre el total ensayado. |
| RN02 · Integridad | Un reintento conserva un único hecho y un pase mantiene un único arribo | Interrumpir el envío, recuperar la ficha y reintentar con el mismo identificador. |
| RN03 · Acceso | Únicamente usuarios autorizados leen o modifican un episodio | Probar acceso desde una sesión ajena al pase, también mediante solicitudes directas al almacenamiento compartido. |
| RN04 · Privacidad | La exportación de análisis excluye datos de contacto, mensajes y referencias que permitan consultar originales | Revisar columnas y contenido con datos sintéticos antes de habilitar la salida. |
| RN05 · Calidad temporal | Los faltantes e inconsistencias quedan explícitos | Ensayar horas desconocidas, empates, cambios de día y huecos de cobertura. |

Estas condiciones todavía requieren comprobación en el entorno del piloto. Las pruebas de interfaz cubren comportamientos concretos de RF01 a RF05.

## Orden de trabajo

Tras revisar los flujos de D02, D03 aborda identificadores e integridad. D04 incorpora almacenamiento y consolidación. D05 verifica acceso y resguardo. D06 comprueba el recorrido completo en equipos reales y la exportación con casos de prueba. Los permisos deben formar parte del diseño de almacenamiento desde el inicio.

[Ver la arquitectura →](07-arquitectura.md) · [Ver el plan de verificación →](09-validacion.md)

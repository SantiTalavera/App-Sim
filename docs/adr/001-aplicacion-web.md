[App-Sim](../../README.md) / Decisiones de arquitectura / ADR-001

# Usar una aplicación web para registrar episodios compartidos

**Estado** · Adoptada para el prototipo en D01. La continuidad de la decisión para el piloto depende del ensayo con participantes.

## Contexto

La oficina puede recibir una consulta y derivarla a una persona que la atiende por otro canal. El estudio necesita conservar el primer arribo y recuperar el mismo episodio al registrar H2. Las [fuentes disponibles](../03-analisis-de-datos.md) no ofrecen esa vinculación de forma sistemática.

## Alternativas consideradas

| Criterio | Formulario conectado a planilla | Aplicación web con bandeja |
| --- | --- | --- |
| Pedido completo en una sola carga | Permite comenzar con poco desarrollo. | Exige construir y probar la interfaz. |
| Derivación | Requiere transferir una referencia y relacionar envíos o automatizar la recuperación. | El receptor puede recuperar la ficha pendiente y agregar el evento. |
| Acceso y correcciones | Requiere lógica adicional para limitar vistas y conservar cambios. | Permite diseñar permisos y trazabilidad por episodio, que deben implementarse y probarse. |
| Esfuerzo inicial | Menor para una captura simple. | Mayor por la gestión de identidad, estado y persistencia. |

La comparación es cualitativa. No se midieron costos de desarrollo ni tiempos de carga comparados.

## Decisión

Construir una interfaz web orientada al teléfono que permita seleccionar la ficha pendiente, derivarla y registrar la primera atención sobre el mismo código. Ensayar primero el flujo con perfiles locales y datos ficticios. La elección del proveedor de almacenamiento queda separada de esta decisión.

## Consecuencias y revisión

La aplicación permite distinguir la hora de carga del momento efectivo y evita pedir al asesor que vuelva a ingresar los datos de la consulta. A cambio, la versión compartida deberá resolver concurrencia, reintentos, permisos y correcciones auditables.

Revisar la elección si la búsqueda de la ficha provoca confusiones, si se duplican eventos, si los permisos fallan o si la carga total por episodio resulta excesiva frente a la meta propuesta de un minuto. Reconsiderar una solución más simple si satisface los mismos criterios de identidad, acceso, trazabilidad y esfuerzo en la [prueba de campo](../09-validacion.md).

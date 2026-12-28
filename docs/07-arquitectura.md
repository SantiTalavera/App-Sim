[App-Sim](../README.md) / 07

# Arquitectura del instrumento

## Versión ejecutable

La aplicación se ejecuta íntegramente en el navegador. La interfaz toma un estado inicial del almacenamiento local o genera ejemplos ficticios. Cada operación cambia ese estado y React vuelve a calcular la bandeja y el detalle visibles.

```mermaid
flowchart TD
    U["Oficina o asesor simulado"] --> I["Interfaz React"]
    I --> M["Reglas y eventos en TypeScript"]
    M --> E["Fichas y cierres en memoria"]
    E --> V["Bandeja, historial y demora"]
    E --> L["Guardado local si está disponible"]
    L -->|Al recargar| E
```

| Componente | Responsabilidad actual |
| --- | --- |
| [src/main.tsx](../src/main.tsx) | Bandeja, búsqueda, pase, revisión, cierre, selección de perfil, filtros y guardado. |
| [src/draft.ts](../src/draft.ts) | Borrador único de captura, validaciones, orden temporal y operación de registro. |
| [src/Capture.tsx](../src/Capture.tsx) y [src/Choices.tsx](../src/Choices.tsx) | Pantalla de alta y de atención, y botones de opción. |
| [src/interpret.ts](../src/interpret.ts) | Lectura local de una nota breve o de una novedad. Devuelve un borrador y sus dudas. |
| [src/spoken.ts](../src/spoken.ts) | Horas dichas en palabras llevadas a números. |
| [src/chat.ts](../src/chat.ts) y [src/Messages.tsx](../src/Messages.tsx) | Lectura de mensajes pegados o de una captura, propuesta de llegada y de primera respuesta, y revisión. |
| [src/ocr.ts](../src/ocr.ts) | Lector experimental de capturas con Tesseract.js, sin servicios externos. |
| [src/batch.ts](../src/batch.ts) y [src/Several.tsx](../src/Several.tsx) | Varias consultas en un texto o una planilla, y elección de cuáles guardar. |
| [src/Intake.tsx](../src/Intake.tsx) | Entrada única: escribir, pegar, arrastrar o elegir un archivo. |
| [src/install.ts](../src/install.ts) y [public/](../public) | Instalación, uso sin conexión y recepción de lo compartido desde el teléfono. |
| [src/followup.ts](../src/followup.ts) | Reglas de novedades, correcciones y unión de fichas duplicadas. |
| [src/find.ts](../src/find.ts) | Búsqueda, fichas compatibles con una novedad y posibles repetidas. |
| [src/Detail.tsx](../src/Detail.tsx), [src/Follow.tsx](../src/Follow.tsx) y [src/Fix.tsx](../src/Fix.tsx) | Ficha con historial, registro de novedades y correcciones. |
| [src/EventTime.tsx](../src/EventTime.tsx) | Día y hora del arribo, del pase y de H2, o fecha y motivo de la hora faltante. |
| [src/model.ts](../src/model.ts) | Tipos, catálogos, generación de ejemplos, lectura local, situación deducida y coherencia temporal de la ficha. |
| [src/Scene.tsx](../src/Scene.tsx) y [src/style.css](../src/style.css) | Ilustraciones de propiedades y presentación adaptable a la pantalla. |
| [vite.config.ts](../vite.config.ts) y [build-notices.mjs](../build-notices.mjs) | Empaquetado de recursos y avisos de licencias en el HTML autónomo. |
| [tests/flow.spec.ts](../tests/flow.spec.ts) | Recorridos reproducibles sobre el HTML compilado. [interpret.spec.ts](../tests/interpret.spec.ts) comprueba la lectura de notas y [seguimiento.spec.ts](../tests/seguimiento.spec.ts) el ciclo posterior. |

### Cómo se suma una forma de carga

Toda modalidad produce un `Draft`. La persona lo revisa en la misma pantalla, `problems` lista lo que impide guardar y `record` abre la ficha o agrega el hecho. Una modalidad nueva solo necesita proponer un borrador y explicar sus dudas. No valida ni guarda por su cuenta.

Los mensajes y las imágenes permanecen en memoria hasta proponer el borrador. No pasan al borrador guardado ni a la ficha. El lector de capturas se copia a `dist/ocr` al compilar y se descarga la primera vez que alguien elige una captura (unos 6 MB). Cada hora se lee dos veces. Si las lecturas difieren, la persona elige. Compartir desde el teléfono, instalar y abrir sin conexión requieren HTTPS o `localhost`.

### Qué se guarda y qué se deduce

Los hechos se agregan a la ficha y nunca se borran. La situación, la demora y el resultado se calculan a partir de los hechos válidos. Una corrección reemplaza el valor vigente y agrega un registro con el anterior, así las reglas leen siempre la lista actual sin reconstruir versiones. `inconsistency` revisa la secuencia completa después de cada novedad, pase o corrección. Los campos nuevos son opcionales, por lo que los registros locales anteriores se abren sin migración.

### Qué sucede al derivar

La interfaz parte de la ficha seleccionada y conserva su código y su lista de eventos. Si se indicó un aviso, agrega un acuse. Luego agrega el pase y cambia `owner` al perfil de destino. La bandeja se filtra por propietario. Al registrar H2, el historial usa el momento del primer evento de arribo y el de atención para calcular la demora.

Si solo se conoce el día de uno de los dos hechos, la ficha omite la duración. Los hechos se muestran en orden cronológico. Si falta una hora, se compara el día.

El estado completo se guarda en el navegador bajo `app-sim.prototipo.v1`. Los borradores y la forma de carga preferida usan claves separadas. Si el guardado falla, la sesión puede continuar en memoria. Un HTML autónomo sirve para ensayar el flujo sin servidor. No incluye sincronización, autenticación, autorización ni garantías de persistencia entre dispositivos. Dos pestañas podrían sobrescribir cambios.

## Diseño para el piloto, sujeto a validación

La [decisión de usar una aplicación web](adr/001-aplicacion-web.md) establece el tipo de instrumento. El proveedor de infraestructura queda abierto. Se propusieron Supabase Auth y PostgreSQL con políticas de acceso por fila, condicionados al acuerdo de resguardo y a las pruebas de permisos. Estas piezas aún no forman parte del prototipo.

| Necesidad | Mecanismo propuesto | Riesgo que aborda |
| --- | --- | --- |
| Identidad y autorización | Sesiones por participante y permisos comprobados en el almacenamiento | Un filtro de interfaz se puede eludir. |
| Transferencia coherente | Guardar evento de pase y cambio de responsable en una operación atómica | Que la ficha figure en una bandeja incorrecta al fallar el envío. |
| Reintentos | Identificador estable por operación y restricción de unicidad | Que una confirmación perdida genere eventos repetidos. |
| Corrección | Conservar valor anterior, autor, evidencia y motivo | Perder el rastro de una modificación durante la revisión. |
| Análisis | Separar fichas, eventos, vínculos y vistas de exportación | Multiplicar arribos por tener más de una fuente. |

En el ensayo compartido se supone conectividad para guardar. Si se pierde la confirmación, la interfaz deberá mostrar el estado incierto y permitir comprobar el resultado antes de reenviar. La frecuencia real de cortes determinará si conviene incorporar borradores protegidos.

## Mantenimiento

Cuando cambie una regla, revisar el diccionario, el requisito y su prueba. Si cambia una decisión de arquitectura, documentar la alternativa elegida y el motivo en un nuevo ADR que enlace el anterior. Mantener las propuestas claramente separadas de las capacidades que ya se pueden ejecutar.

[Recorrer las pantallas →](08-flujos-de-usuario.md)

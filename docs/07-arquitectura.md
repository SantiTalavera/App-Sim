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
| [src/main.tsx](../src/main.tsx) | Bandeja, búsqueda, selección de perfil y coordinación de pantallas. |
| [src/store.ts](../src/store.ts) y [src/Spaces.tsx](../src/Spaces.tsx) | Dónde se guarda cada lista (ejemplos, práctica, anteriores) y cómo se cambia, vacía o recupera. |
| [src/Row.tsx](../src/Row.tsx), [src/Step.tsx](../src/Step.tsx) y [src/Help.tsx](../src/Help.tsx) | Fila de la bandeja, derivación y dudas, y ayuda. |
| [src/draft.ts](../src/draft.ts) | Borrador único de captura, validaciones, orden temporal y operación de registro. |
| [src/Capture.tsx](../src/Capture.tsx), [src/ByHand.tsx](../src/ByHand.tsx) y [src/Choices.tsx](../src/Choices.tsx) | Pantalla de alta y de atención, formulario completo y botones de opción. |
| [src/interpret.ts](../src/interpret.ts) | Lectura local de una nota breve o de una novedad. Devuelve un borrador y sus dudas. |
| [src/spoken.ts](../src/spoken.ts) | Horas dichas en palabras llevadas a números. |
| [src/chat.ts](../src/chat.ts) y [src/Messages.tsx](../src/Messages.tsx) | Lectura de mensajes pegados o de una captura, propuesta de llegada y de primera respuesta, y revisión. [src/Shot.tsx](../src/Shot.tsx) muestra la captura o un recorte desde la memoria. |
| [src/ocr.ts](../src/ocr.ts) | Lector experimental de capturas, sin servicios externos. Encuentra las burbujas por su forma, no por su color, y lee cada renglón con el modelo de [reader/](../reader) (PP-OCRv6 tiny) sobre ONNX Runtime Web. |
| [src/speech.ts](../src/speech.ts) | Qué hace cada parte de un mensaje (saluda, promete, deriva, informa, pregunta) y si contesta lo que se había pedido. |
| [src/batch.ts](../src/batch.ts) y [src/Several.tsx](../src/Several.tsx) | Varias consultas en un texto o una planilla, y elección de cuáles guardar. |
| [src/Intake.tsx](../src/Intake.tsx) | Entrada única: escribir, pegar, arrastrar o elegir un archivo. |
| [src/Summary.tsx](../src/Summary.tsx) | Resumen de lo leído, con la cita que lo respalda, para confirmar en un paso. |
| [src/study.ts](../src/study.ts) | Tablas de análisis y aviso de derivación. |
| [src/merge.ts](../src/merge.ts) | Archivo por teléfono, unión y resolución de contradicciones. |
| [src/Day.tsx](../src/Day.tsx) y [src/Team.tsx](../src/Team.tsx) | Cierre por día y salida de datos del estudio. |
| [src/install.ts](../src/install.ts) y [public/](../public) | Instalación, uso sin conexión y recepción de lo compartido desde el teléfono. |
| [src/followup.ts](../src/followup.ts) | Reglas de novedades, correcciones y unión de fichas duplicadas. |
| [src/find.ts](../src/find.ts) | Búsqueda, fichas compatibles con una novedad y grado de parecido con una carga nueva. [src/Alike.tsx](../src/Alike.tsx) lo muestra. |
| [src/Detail.tsx](../src/Detail.tsx), [src/Follow.tsx](../src/Follow.tsx) y [src/Fix.tsx](../src/Fix.tsx) | Ficha con historial, registro de novedades y correcciones. |
| [src/EventTime.tsx](../src/EventTime.tsx) | Día y hora del arribo, del pase y de H2, o fecha y motivo de la hora faltante. |
| [src/model.ts](../src/model.ts) | Tipos, catálogos, generación de ejemplos, situación deducida y coherencia temporal de la ficha. |
| [src/Scene.tsx](../src/Scene.tsx) y [src/style.css](../src/style.css) | Ilustraciones de propiedades y presentación adaptable a la pantalla. |
| [vite.config.ts](../vite.config.ts) y [build-notices.mjs](../build-notices.mjs) | Empaquetado de recursos y avisos de licencias en el HTML autónomo. |
| [tests/flow.spec.ts](../tests/flow.spec.ts) | Recorridos reproducibles sobre el HTML compilado. [interpret.spec.ts](../tests/interpret.spec.ts) comprueba la lectura de notas y [seguimiento.spec.ts](../tests/seguimiento.spec.ts) el ciclo posterior. [estudio.spec.ts](../tests/estudio.spec.ts) comprueba cierre, unión y exportación. |

### Cómo se suma una forma de carga

Toda modalidad produce un `Draft`. La persona lo revisa en el resumen o en el formulario completo, `problems` lista lo que impide guardar y `record` abre la ficha o agrega el hecho. Una modalidad nueva solo necesita proponer un borrador y explicar sus dudas. No valida ni guarda por su cuenta.

Los mensajes y las imágenes permanecen en memoria hasta proponer el borrador. No pasan al borrador guardado ni a la ficha. La captura se puede volver a mirar hasta guardar, cancelar o traer otra, y su dirección temporal se libera en ese momento. El lector de capturas se copia a `dist/ocr` al compilar y se descarga la primera vez que alguien elige una captura (19 MB, unos 8 MB si el servidor comprime). Cada hora se lee al menos dos veces. Si no coinciden o la letra es diminuta, la persona elige. Compartir desde el teléfono, instalar y abrir sin conexión requieren HTTPS o `localhost`.

### Cómo se propone la primera respuesta

Solo cuenta lo que tiene evidencia a favor. Cada mensaje nuestro se divide en partes, porque una disculpa no anula la respuesta que la sigue. El resultado es «sí», «no» o «duda». «Todavía no sé si está disponible» no informa. «No está disponible, se reservó» sí. Una suposición se pregunta. Una duda anterior a la respuesta se pregunta y bloquea la propuesta hasta contestarla. Un «sí» suelto vale solo si el interesado había hecho una pregunta cerrada.

Quién escribió cada mensaje sale del lado de la burbuja. Si la imagen no tiene dos columnas, se propone por el contenido y la persona confirma. Si en una captura no se ve una respuesta, no se la da por pendiente: se pregunta. Quién consulta sale de los nombres (Keymex, asesor, el nombre propio que la app recordó en ese dispositivo) o de señales claras del contenido. Si no alcanzan, se pregunta. Antes de sumar un chat a una ficha se comprueba que la llegada coincida. Si no coincide, no se guarda hasta elegir a dónde va.

Las reglas son deterministas, no hay un modelo de lenguaje ni porcentajes de confianza.

### Qué se guarda y qué se deduce

Los hechos se agregan a la ficha y nunca se borran. La situación, la demora y el resultado se calculan a partir de los hechos válidos. Una corrección reemplaza el valor vigente y agrega un registro con el anterior, así las reglas leen siempre la lista actual sin reconstruir versiones. `inconsistency` revisa la secuencia completa después de cada novedad, pase o corrección. Los campos nuevos son opcionales, por lo que los registros locales anteriores se abren sin migración.

### Qué sucede al derivar

La interfaz parte de la ficha seleccionada y conserva su código y su lista de eventos. Si se indicó un aviso, agrega un acuse. Luego agrega el pase y cambia `owner` al perfil de destino. La bandeja se filtra por propietario. Al registrar H2, el historial usa el momento del primer evento de arribo y el de atención para calcular la demora.

Si solo se conoce el día de uno de los dos hechos, la ficha omite la duración. Los hechos se muestran en orden cronológico. Si falta una hora, se compara el día.

Cada lista se guarda en el navegador con su clave: `app-sim.ejemplos.v1`, `app-sim.practica.v1` y `app-sim.prototipo.v1` para lo cargado hasta la versión anterior, que se conserva sin clasificar. Los borradores y la forma de carga preferida usan claves separadas. Si el guardado falla, la sesión puede continuar en memoria. Un HTML autónomo sirve para ensayar el flujo sin servidor. No incluye sincronización, autenticación, autorización ni garantías de persistencia entre dispositivos. Dos pestañas abiertas se actualizan entre sí. Si el registro guardado no se puede leer, se conserva una copia en una clave terminada en `.ilegible` antes de empezar de nuevo.

### Cómo se juntan varios teléfonos

Cada persona envía un archivo. `merge` reconoce la misma consulta por `uid`, reúne sus hechos sin repetirlos y mantiene las correcciones. Manda la historia y no la fecha del archivo: si una copia contiene todos los hechos de otra, es posterior y vale su decisión. Así, separar dos fichas se respeta aunque después se sume un archivo donde seguían unidas. El orden y las repeticiones no cambian el resultado.

Si dos teléfonos cambiaron lo mismo cada uno por su lado, se conservan las dos versiones y el equipo elige en **Datos del estudio**. Mientras tanto, una respuesta en disputa no produce demora y una unión en disputa cuenta como dos. Lo resuelto queda en el archivo unido. Los archivos de ejemplos no se unen con otros. Dos personas que cargaron por separado el mismo pedido, sin aviso de derivación, siguen siendo dos fichas: el archivo no lleva datos personales para detectarlo.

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

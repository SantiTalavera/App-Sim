[App-Sim](../README.md) / 05

# Diccionario de datos

Este diccionario resume el diseño lógico de A07 y C02–C03. Sirve para interpretar la medición y comparar la exportación local con el diseño completo. La última sección muestra cómo se representa hoy una parte de esos datos en [el código](../src/model.ts).

Cada ficha principal representa un episodio. Cada evento pertenece a una ficha. Un evento puede tener respaldo en varias fuentes. Una señal sin pedido puede conservarse sin crear un episodio. La vista de análisis tendrá una fila por episodio elegible consolidado.

## Ficha del episodio

| Campo | Tipo | Regla |
| --- | --- | --- |
| `id_episodio` | Código único | Generación automática, aleatoria y sin datos personales. Se conserva al derivar. |
| `id_ventana` | Código | Período y cuentas bajo observación según el arribo real. |
| `inclusion` | Categoría | Elegible, en revisión o fuera de alcance. |
| `motivo_inclusion` | Categoría | Exigido para revisión o exclusión. Por ejemplo, inicio incierto o duplicado. |
| `id_principal` | Referencia | Si se confirma una repetición, apuntar a la ficha principal sin ciclos. |
| `id_contacto` | Código interno opcional | Una misma persona puede tener varias necesidades. |
| `origen_captacion` | Categoría | Procedencia acreditada o desconocida. No deducirla del canal de H2. |
| `operacion_solicitada` | Categoría | Venta, alquiler, alquiler temporario, varias, otra o sin determinar. La compra se agrupa con venta. |
| `tipo_solicitado`, `zona_solicitada` | Categorías opcionales | Describen la búsqueda. Pueden diferir de la propiedad ofrecida. |

## Eventos

| Campo | Tipo | Regla |
| --- | --- | --- |
| `id_evento`, `id_episodio` | Código y referencia | Un hecho identificable ligado a una ficha existente. Un solo arribo por episodio elegible. |
| `tipo_evento` | Categoría | Arribo, aviso interno, automatización, H1, derivación, H2, seguimiento, decisión de no atender o control de cierre. |
| `canal` | Categoría | Medio del evento. Distinguir cuenta institucional, asesor, portal, teléfono, red social y aviso. En controles internos puede no aplicar. |
| `id_responsable`, `id_destino` | Códigos | Identificar al receptor o actor y, en cada pase, la cuenta receptora, destino externo o desconocido. |
| `accion_h2` | Categoría condicional | Información pertinente, aclaración necesaria o gestión concreta. Obligatoria para H2. |
| `momento_evento` | Fecha y hora local | Instante del hecho. Si solo se conoce el día, conservarlo sin inventar una hora. |
| `precision` | Categoría | Segundo, minuto, solo fecha, aproximada o desconocida. Solo usar minutos o segundos fiables para diferencias exactas. |
| `fuente_evento`, `motivo_faltante` | Categorías | Procedencia de la evidencia y causa de cualquier ausencia o incertidumbre. |
| `cargado_en`, `cargado_por` | Instante y código | Identifican el registro. La persona que carga puede ser distinta de la que atendió. |

## Vínculos y publicación

| Campo | Tipo | Regla |
| --- | --- | --- |
| `id_vinculo`, `referencia_fuente` | Códigos | Una relación por candidato. La referencia al original es de acceso restringido. |
| `id_evento` | Referencia opcional | Vacía si solo se dispone de una señal. |
| `estado_vinculo`, `criterio_vinculo` | Categorías | Confirmado, candidato, descartado o señal sin pedido. Documentar el fundamento. Solo consolidar confirmados. |
| `id_inmueble` | Código opcional | Una alternativa para la misma búsqueda no crea otra consulta. |
| `operaciones_publicadas` | Lista | Conservar todas las opciones de la publicación. |
| `tipo_publicado`, `zona_publicada` | Categorías | Atributos publicados, sin dirección exacta. |

## Vista de análisis

| Campo | Tipo | Cálculo o condición |
| --- | --- | --- |
| `id_episodio` | Referencia única | Ficha principal elegible. |
| `estado_observacion` | Categoría | Uno de los seis estados de la tabla siguiente. |
| `ultimo_control`, `seguimiento_continuo`, `motivo_cierre` | Instante y categorías | Registrar hasta cuándo y con qué continuidad se pudo observar. Explicitar el motivo de cierre o la falta de evidencia. |
| `t_arribo`, `t_h1`, `t_h2` | Instantes | Primer pedido, primera comunicación humana y primera atención efectiva acreditados. H1 puede coincidir con H2. |
| `demora_h2_min` | Minutos calendario | H2 menos arribo con horas fiables y orden válido. Revisar diferencias negativas y empates de orden incierto. |
| `cota_min` | Minutos calendario | Último control menos arribo solo si hay censura y horas fiables. Mantener vacía la demora exacta. |
| `entre_arribos_min` | Minutos calendario | Arribo actual menos anterior en la misma serie continua. Vacío al iniciar un tramo o si falta un pedido intermedio por ordenar. |

| Estado de observación | Evidencia necesaria | Resultado temporal |
| --- | --- | --- |
| Pendiente | Seguimiento abierto | Esperar nueva evidencia. |
| H2 con hora fiable | Acción y hora confirmadas | Demora si también se conoce el arribo. |
| H2 sin hora fiable | Acción confirmada | Sin duración exacta. |
| Censura a derecha | Ausencia de H2 comprobada hasta el corte con continuidad | Solo cota, si es calculable. |
| Seguimiento incompleto | Falta de evidencia para decidir si hubo H2 | Sin duración ni cota por defecto. |
| Decisión de no atender | Decisión explícita acreditada | Analizar por separado. El silencio del interesado no la demuestra. |

## Correspondencia con D02

| Prototipo | Significado y límite |
| --- | --- |
| `Case.uid` | Identificador aleatorio de la consulta. Se conserva al derivar y permite unir teléfonos aunque el código visible se repita. Falta en fichas anteriores, que se reconocen por código y momento de carga. |
| `Case.id`, `owner`, `op`, `type`, `zone` | Código secuencial de demostración, perfil actual y atributos solicitados. |
| `Case.events[]` | Secuencia de objetos `Hit`. La ficha contiene sus eventos, sin identificador independiente de evento. |
| `Hit.kind`, `by`, `detail` | Clase, perfil y detalle. Canal, acción o destino aún comparten texto de presentación según el evento. |
| `Hit.at`, `saved` | Milisegundos desde época Unix para hecho y carga. Si solo se conoce la fecha del arribo o de H2, `at` queda en `null` y se conservan `day` (AAAA-MM-DD) y `reason`. La marca de carga permanece independiente. |
| `Hit.kind = "Acuse"` | Primera comunicación humana que no resuelve (H1). Surge del aviso al derivar o de elegir «Solo saludar o avisar». Mantiene abierta la espera. |
| `Case.doubt` | Motivo de revisión. El filtro de bandeja no equivale al estado estadístico de observación. |
| `Hit.kind = "Control"` | Alguien comprobó a esa hora que seguía sin respuesta (`ultimo_control`). No detiene la espera. |
| `State.days` | Cierre por perfil y día: `review` (todo, parte, no pudo, no trabajó), `count` contado en los chats, `loaded` cargadas en ese momento, `saved` y `before` con los cierres que reemplazó. «No atendió» es de versiones anteriores y no aclaraba si trabajó. Falta desagregar por canal y tramo. |
| `Case.ref` | Seña opcional para reconocer la ficha, por ejemplo «2 amb. con balcón». Se rechaza lo que parece un teléfono o un mail. No detecta nombres. Se excluye de los archivos del estudio. Sí viaja en el aviso de derivación, que una persona envía a quien recibe la consulta. |
| `Case.same` | Código de la ficha principal si se verificó que es el mismo pedido (`id_principal`). La ficha unida se conserva y no aporta un arribo. |
| `Case.origin` | Lista de la que salió: `ejemplos`, `practica` o `desconocido`. Los registros y archivos anteriores no lo decían y quedan como desconocidos. |
| `Case.issues` | Contradicciones encontradas al unir archivos, con cada versión. Se vacía al resolverlas. |
| `Hit.main` | En una aclaración, `uid` de la ficha principal. Vacío si se decidió que no era la misma. |
| `Hit.kind = "Novedad"` | Hito opcional: el interesado escribió, se le respondió, visita coordinada, se espera al interesado o queda por contactarlo. |
| `Hit.kind = "Cierre"` | Resultado general elegido por una persona. Una novedad posterior reabre la ficha. |
| `Hit.kind = "Corrección"` | Registro de una rectificación. `of` indica la posición del hecho y `changes` guarda campo, valor anterior y nuevo. `saved` es cuándo, `by` quién y `detail` el motivo. No es un hecho de la atención. |
| `Hit.how` | Forma de carga: botones, texto, chat, captura, lote o tabla. Opcional. Describe el registro, no el canal de la consulta (`fuente_evento` parcial). |
| `Hit.reason` = «Aproximada: cerca de las …» | Hora recordada sin precisión. `at` queda en `null` y no produce duración. |
| `Hit.void` | Hecho anulado. Permanece en la ficha y se excluye de demoras y estados. |
| Situación | No se guarda. `situation()` la deduce de H2, novedades y cierres válidos. La duda y el responsable son independientes. |
| `Draft` | Borrador de captura. Se guarda aparte, por perfil y ficha, hasta confirmar. No es un registro del estudio ni integra `State`. El texto libre se descarta al guardar. |

## Archivos del estudio

| Archivo | Una fila por | Para qué sirve |
| --- | --- | --- |
| `consultas.csv` | Consulta no unida a otra | Llegada, estado, demora, cota, derivaciones y precisión de cada hora. Usar primero las filas con `revisar` vacío. |
| `hechos.csv` | Hecho, incluidos los anulados y las correcciones | Reconstruir y auditar una ficha. |
| `cobertura.csv` | Cuenta y día | Contadas, cargadas al cerrar y cargadas ahora, con su diferencia. Distingue «sin cierre» de «cero». |

El nombre de cada archivo empieza con la lista de origen, y la columna `origen` la repite por fila. `episodio` es el identificador único: `codigo` se repite entre teléfonos.

**Cambios de formato.** `consultas.csv` suma `origen`, `respuestas_posibles`, `demoras_posibles` y `revisar`. Si hay dos horas de respuesta en disputa, `respuesta` y `demora_min` salen vacías y las candidatas quedan en las columnas nuevas. Si lo que se discute es la llegada, también queda vacía y `revisar` muestra las dos horas. En `cobertura.csv`, `diferencia` (cargadas menos contadas) reemplaza a `faltan`, con `cargadas_al_cerrar`, `diferencia_al_cerrar`, `situacion`, `cierres` y `contadas_antes`. La app sigue abriendo los archivos del formato anterior.

`estado` separa respuestas en conflicto, respuesta con hora, respuesta sin hora confiable, sin respuesta comprobada (la única con `cota_min`), sin respuesta registrada, seguimiento perdido, desistió, se decidió no atender y terminada sin respuesta. `entre_arribos_min` no se exporta: solo tiene sentido en tramos con cobertura continua, y eso se decide al analizar. `fuera_de_horario` usa lunes a viernes de 9 a 17 como referencia y no describe la disponibilidad de nadie.

[Ver requisitos y alcance →](06-requerimientos.md)

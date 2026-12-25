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
| [src/main.tsx](../src/main.tsx) | Formularios, validación de horas, operaciones sobre fichas, selección de perfil, filtros y guardado. |
| [src/EventTime.tsx](../src/EventTime.tsx) | Captura del arribo y de H2 al minuto o con fecha y motivo de la hora faltante. |
| [src/model.ts](../src/model.ts) | Tipos, catálogos, generación de ejemplos, lectura local y funciones de tiempo y clasificación. |
| [src/Scene.tsx](../src/Scene.tsx) y [src/style.css](../src/style.css) | Ilustraciones de propiedades y presentación adaptable a la pantalla. |
| [vite.config.ts](../vite.config.ts) y [build-notices.mjs](../build-notices.mjs) | Empaquetado de recursos y avisos de licencias en el HTML autónomo. |
| [tests/flow.spec.ts](../tests/flow.spec.ts) | Recorridos reproducibles sobre el HTML compilado. |

### Qué sucede al derivar

La interfaz parte de la ficha seleccionada y conserva su código y su lista de eventos. Si se indicó un aviso y no había un acuse previo, agrega un acuse. Luego agrega el pase y cambia `owner` al perfil de destino. La bandeja se filtra por propietario. Al registrar H2, el historial usa el momento del primer evento de arribo y el de atención para calcular la demora.

Si solo se conoce el día de uno de los dos hechos, la ficha conserva la secuencia de carga y omite la duración. Con marcas completas muestra los eventos en orden cronológico.

El estado completo se guarda en el navegador bajo `app-sim.prototipo.v1`. Si el guardado falla, la sesión puede continuar en memoria. Un HTML autónomo sirve para ensayar el flujo sin servidor. No incluye sincronización, autenticación, autorización ni garantías de persistencia entre dispositivos. Dos pestañas podrían sobrescribir cambios.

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

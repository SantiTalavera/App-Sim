# App-Sim

**¿Cuánto tarda una persona en recibir ayuda después de enviar una consulta inmobiliaria?** App-Sim permite registrar el primer pedido, seguirlo entre la oficina y los asesores y medir el tiempo hasta que alguien empieza a resolverlo.

Proyecto académico de **Simulación de Sistemas**. Este repositorio contiene el instrumento de captura en etapa de prototipo. Funciona en el navegador, usa datos ficticios y permite probar el flujo en una sola pestaña. Todavía no está habilitado para datos reales.

## El problema de medición

Una consulta puede generar un aviso interno, un mensaje de derivación y una respuesta por otro canal. Si contamos cada registro como un pedido, inflamos la demanda. Si detenemos el reloj ante el primer saludo, subestimamos la espera.

En este ejemplo, el pedido llega a las **10:00**, la oficina anuncia el pase a las **10:02** y el asesor informa los requisitos a las **10:25**. Aunque los tres hechos se carguen a las 11:00, el resultado es **un arribo y 25 minutos hasta la primera atención humana efectiva (H2)**.

## Aporte al estudio de simulación

Los arribos permiten estudiar la demanda y evaluar los tiempos entre pedidos como posible entrada de una simulación de eventos discretos. La demora hasta H2 es una medida de desempeño con la que se podría contrastar el modelo. La aplicación registra hechos para el estudio. La construcción del simulador y el ajuste de distribuciones son etapas posteriores.

## Demostración

| 1 · Recibir | 2 · Derivar | 3 · Verificar |
| :--- | :--- | :--- |
| [![Bandeja de consultas pendientes](docs/img/bandeja.png)](docs/img/bandeja.png) | [![Pase de AS-053 al asesor R07 con aviso](docs/img/pase.png)](docs/img/pase.png) | [![Historial de AS-053 y demora de 25 minutos](docs/img/historial.png)](docs/img/historial.png) |
| La oficina abre una ficha. | El aviso mantiene abierta la espera. | El asesor registra H2 en la misma ficha. |

[Reproducir el ejemplo paso a paso](docs/08-flujos-de-usuario.md) · [Entender cómo se calcula la demora](docs/02-modelo-conceptual.md)

**Dos formas de carga.** «Con botones» pide pocos toques y la hora en cuatro números (`1015`). «Texto, chat o captura» acepta una frase (`WhatsApp alquiler 1015, respondí 1028`), mensajes copiados de WhatsApp, una captura, varias consultas juntas o celdas de una planilla. Propone la llegada y la primera respuesta en un resumen, y nada se guarda hasta confirmarlo. En la computadora alcanza con `Ctrl+V` sobre la bandeja. Si el chat no corresponde a la ficha abierta, trae dos pedidos o parece una charla personal, lo pregunta. La lectura ocurre en el navegador y no conserva mensajes ni imágenes. El dictado depende del teclado del teléfono.

**Capturas, en etapa experimental.** Necesitan abrir la aplicación con `npm run dev` o `npm run preview`. El archivo suelto `dist/index.html` no puede cargar el lector. Las horas que no se leen con seguridad se preguntan. También se pregunta quién escribió si la imagen no lo muestra, y si un mensaje dudoso ya era una respuesta.

**Después de responder.** El cuadro de búsqueda encuentra una consulta por su seña, su código o la hora del primer mensaje (`1012`). También lee novedades, como `el del departamento respondió 1530`, y siempre pide elegir la ficha. El seguimiento es opcional. El lápiz corrige un dato y conserva el valor anterior.

**Si falta la hora**, probá «No sé la hora» al registrar el pedido o la atención. La ficha conserva el día y el motivo. Si ambas horas son fiables, vas a ver la demora antes de confirmar. El registro de cero minutos requiere confirmar que ambos hechos ocurrieron en el mismo minuto.

**Cierre y datos del estudio.** En **Jornada** cada persona cuenta en sus chats cuántas consultas recibió, y recién después la app lo compara con lo cargado. **Enviar los datos al equipo** arma un archivo sin señas ni mensajes. El equipo puede unir los archivos de varios teléfonos y descargar consultas, hechos y cobertura en CSV. Como no hay servidor, una derivación llega al otro teléfono con un aviso que se copia y se pega.

## Arquitectura

La interfaz usa **React y TypeScript**. Vite genera un HTML autónomo con estilos, iconos y fuentes. Los ejemplos se guardan en `localStorage` cuando está disponible. El selector de perfiles simula las bandejas. Cualquier persona con acceso al navegador puede cambiar de perfil. Dos dispositivos no comparten registros: se pasan avisos de derivación y archivos cuando una persona los envía. En iPhone conviene instalar la app en la pantalla de inicio, porque Safari puede borrar los datos de un sitio sin uso.

## Documentación

| Pregunta | Lectura |
| --- | --- |
| ¿Qué problema se estudia y con qué alcance? | [01 · Contexto](docs/01-contexto.md) |
| ¿Qué cuenta como consulta o respuesta? | [02 · Modelo conceptual](docs/02-modelo-conceptual.md) |
| ¿Qué información se puede recuperar del CRM? | [03 · Análisis de datos](docs/03-analisis-de-datos.md) |
| ¿Quién registra cada hecho y durante cuánto tiempo? | [04 · Protocolo de medición](docs/04-protocolo-de-medicion.md) |
| ¿Qué significa cada campo y cómo se trata un faltante? | [05 · Diccionario de datos](docs/05-diccionario-de-datos.md) |
| ¿Qué hace hoy la aplicación y qué falta? | [06 · Requerimientos](docs/06-requerimientos.md) |
| ¿Dónde vive cada responsabilidad? | [07 · Arquitectura](docs/07-arquitectura.md) |
| ¿Cómo se ensayan la atención directa y la derivada? | [08 · Flujos de usuario](docs/08-flujos-de-usuario.md) |
| ¿Cómo se verifica el instrumento antes del piloto? | [09 · Validación](docs/09-validacion.md) |
| ¿Por qué construir una aplicación web? | [ADR-001 · Elección del instrumento](docs/adr/001-aplicacion-web.md) |

## Instalación y ejecución

Con Node.js 22.12 o superior y npm, ejecutá lo siguiente y abrí la dirección local que informa Vite.

```sh
git clone https://github.com/SantiTalavera/App-Sim.git
cd App-Sim
npm ci
npm run dev
```

## Pruebas automatizadas

Las pruebas de Playwright abren el archivo compilado. Volvé a compilar después de modificar el código. Instalá Chromium una vez o indicá la ruta de un ejecutable compatible con la variable `CHROMIUM_PATH`.

```sh
npm run build
npx playwright install chromium
npm test
```

También podés abrir `dist/index.html` directamente para probar la interfaz. Usá la misma pestaña al cambiar de perfil. El almacenamiento local puede variar entre navegadores y formas de apertura.

## Estado y próximos pasos

El prototipo D02 permite ensayar el registro, la derivación, la primera atención, el seguimiento opcional, las correcciones, la revisión, el cierre diario y la exportación por archivos. Sigue pendiente probar el flujo en teléfonos físicos, medir el esfuerzo de carga e implementar el almacenamiento compartido y los permisos antes del piloto. Para empezar un ensayo sin ejemplos, elegí **Cómo probar**, **Reiniciar demo** y **Empezar con la lista vacía**.

**Al contribuir**, actualizá la documentación correspondiente junto con los cambios de comportamiento o arquitectura. Registrá las decisiones relevantes en [docs/adr](docs/adr/). Usá solo ejemplos ficticios. Mantené fuera del repositorio las exportaciones, conversaciones, capturas de terceros y credenciales.

# App-Sim

**¿Cuánto tarda una persona en recibir ayuda después de enviar una consulta inmobiliaria?** App-Sim permite registrar el primer pedido, seguirlo entre la oficina y los asesores y medir el tiempo hasta que alguien empieza a resolverlo.

Proyecto académico de **Simulación de Sistemas**. Este repositorio contiene el instrumento de captura en etapa de prototipo. Funciona en el navegador, usa datos ficticios y permite probar el flujo completo en una sola computadora. Todavía no está habilitado para datos reales.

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

## Instalación y ejecución

Necesitás Git, npm y Node.js 22.12 o superior.

```sh
git clone https://github.com/SantiTalavera/App-Sim.git
cd App-Sim
npm ci
npm run dev
```

Abrí en el navegador la dirección que aparece en la terminal, normalmente `http://localhost:5173`. Si ya tenías el repositorio, actualizalo con `git switch main` y `git pull`, y volvé a ejecutar `npm ci`.

## Primera prueba

Alcanza con un navegador y unos minutos. Usá solo datos inventados.

**Perfiles.** El selector de perfil permite ponerse en el lugar de cada persona. **Oficina** recibe y deriva. **Asesor R07** y **Asesor R12** reciben consultas propias y las que les derivan. Cada perfil ve en su bandeja lo que tiene a cargo.

**Listas.** La etiqueta junto a la fecha indica qué lista está en uso. **Ejemplos** trae consultas inventadas y **Práctica** empieza vacía. No se mezclan, y cambiar de lista no borra nada. Lo cargado con versiones previas queda en **Registros anteriores**.

1. **Cargar un chat.** Con el perfil **Oficina**, tocá **Ayuda** (o **?** en el teléfono) y después **Probar con un chat de ejemplo**. Revisá la llegada y la primera respuesta propuestas, y guardá. La consulta queda en **Respondidas**, dentro de la lista **Ejemplos**.
2. **Empezar una lista vacía.** Tocá la etiqueta **Ejemplos** y elegí **Práctica**. El resto del recorrido se hace ahí.
3. **Cargar una pendiente.** Tocá **Nueva consulta**, elegí **A mano**, completá los datos e indicá que todavía no le respondieron. Queda en **Sin respuesta**.
4. **Derivarla.** Abrí esa consulta, tocá **Derivar** y elegí **Asesor R07**. El pase no cuenta como respuesta: la espera sigue corriendo desde la llegada.
5. **Atenderla.** Cambiá el perfil a **Asesor R07**. Es la misma consulta, con el mismo código. Tocá **Ya respondí** e indicá qué se hizo, por dónde y a qué hora. La consulta pasa a **Respondidas** y su ficha muestra la demora total.
6. **Seguirla.** En **Respondidas**, tocá **Novedad** para anotar, por ejemplo, que volvió a escribir. Es opcional y no cambia la primera respuesta.
7. **Corregirla.** Abrí la consulta y tocá el lápiz junto a un dato. El valor anterior queda a la vista.
8. **Cerrar la jornada.** En **Mi jornada** (**Jornada** en el teléfono) indicá si revisaste tus canales y cuántas consultas nuevas contaste. La app lo compara con lo cargado. Si no coincide, podés guardar igual y la diferencia queda registrada.
9. **Exportar.** Abrí **Datos del estudio** (en el teléfono, **?** y **Exportar o unir datos**). **Enviar al equipo** genera el archivo para compartir. En **Para quienes hacen el estudio** se unen los archivos de varias personas y se descargan `consultas.csv`, `hechos.csv` y `cobertura.csv`. El [diccionario de datos](docs/05-diccionario-de-datos.md) explica cada columna.

También se puede cargar una frase (`WhatsApp alquiler 1015, respondí 1028`), mensajes copiados de WhatsApp Web, una captura o varias consultas juntas. La app propone los datos, pregunta lo dudoso y no guarda nada hasta que se confirma. La lectura ocurre en el navegador, sin conservar mensajes ni imágenes. Los [flujos de usuario](docs/08-flujos-de-usuario.md) cubren los demás casos.

## Limitaciones actuales

- **Los datos viven en un solo navegador.** Se guardan en `localStorage`. Otro navegador, otro dispositivo u otra dirección local empiezan con sus propias listas. Borrar los datos del sitio elimina lo cargado, así que conviene exportar antes. En iPhone conviene instalar la app en la pantalla de inicio, porque Safari puede borrar los datos de un sitio sin uso.
- **No hay sincronización.** Entre dos dispositivos, una derivación se pasa con **Avisarle**, que genera un aviso para copiar y pegar. Los registros se juntan uniendo archivos. Si dos personas cargan el mismo pedido por separado, quedan dos fichas.
- **Los perfiles no son cuentas.** Cualquiera con acceso al navegador puede cambiar de perfil.
- **La lectura de capturas es experimental.** Funciona con `npm run dev` o `npm run preview`, no con el archivo `dist/index.html` abierto directamente. Conviene revisar siempre las horas propuestas.
- **Falta probarla en teléfonos físicos** y medir el esfuerzo de carga. Antes del piloto también hacen falta el almacenamiento compartido y los permisos. Por eso todavía no se usan datos reales.

## Arquitectura

La interfaz usa **React y TypeScript**. Vite genera un HTML autónomo con estilos, iconos y fuentes. El lector de capturas se sirve aparte desde la misma aplicación y corre en el navegador. No hay servidor ni servicios externos. El detalle está en [07 · Arquitectura](docs/07-arquitectura.md).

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

## Pruebas automatizadas

Las pruebas de Playwright abren el archivo compilado. Volvé a compilar después de modificar el código. Instalá Chromium una vez o indicá la ruta de un ejecutable compatible con la variable `CHROMIUM_PATH`.

```sh
npm run build
npx playwright install chromium
npm test
```

También podés abrir `dist/index.html` directamente para probar la interfaz.

## Contribuir

Actualizá la documentación correspondiente junto con los cambios de comportamiento o arquitectura. Registrá las decisiones relevantes en [docs/adr](docs/adr/). Usá solo ejemplos ficticios. Mantené fuera del repositorio las exportaciones, conversaciones, capturas de terceros y credenciales.

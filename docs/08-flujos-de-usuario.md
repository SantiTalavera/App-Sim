[App-Sim](../README.md) / 08

# Cómo probar el flujo de atención

Usá la [versión local](../README.md) con datos ficticios. Para repetir la demostración en la misma pestaña, abrí **Cómo probar**, elegí **Reiniciar demo** y confirmá con **Restaurar ejemplos**. Esta acción reemplaza los cambios locales por los ejemplos iniciales.

## Recorrido con derivación

Elegí una fecha pasada para que la aplicación acepte todas las horas del ejemplo. En la prueba automatizada el reloj marca las 11:00. Si lo hacés manualmente, la carga mostrará la hora de tu sesión.

| Paso | Acción | Qué deberías observar |
| --- | --- | --- |
| 1 | En **Oficina**, elegí **Nueva** o **Nueva consulta**. Indicá WhatsApp institucional, las 10:00 y alquiler. Guardá. | La ficha queda en espera. Después de reiniciar, el primer código nuevo es `AS-053`. |
| 2 | En la ficha elegí **Derivar**, seleccioná **Asesor R07** e indicá las 10:02. Marcá el aviso al interesado y confirmá el pase. | La ficha sale de la bandeja de Oficina. Quedan registrados el acuse y el pase. |
| 3 | Cambiá el perfil a **Asesor R07**. Buscá el código en **Pendientes**. | La ficha mantiene el arribo de las 10:00. El aviso aún no produjo H2. |
| 4 | Elegí **Registrar atención**, **Información pertinente**, WhatsApp del asesor y las 10:25. Guardá. | En **Historial** aparecen cuatro eventos y una demora de **25 min**. |

[Abrir la bandeja](img/bandeja.png) · [Ver el pase](img/pase.png) · [Inspeccionar el historial](img/historial.png)

## Cómo elegir el recorrido

```mermaid
flowchart TD
    A["Pedido verificable"] --> B{"¿Continúa una búsqueda?"}
    B -->|Sí| C["Recuperar ficha"]
    B -->|No| D["Abrir ficha"]
    B -->|Incierto| R["Marcar para revisión"]
    C --> E{"¿Hubo atención efectiva?"}
    D --> E
    E -->|Sí| H["Registrar H2 una vez"]
    E -->|No| P{"¿Cambia el responsable?"}
    P -->|Sí| F["Derivar con el mismo código"]
    F --> G["Mantener pendiente"]
    P -->|No| G
    G -->|Al atender| H
```

**Atención directa.** Si la misma persona recibe y responde, en el alta seleccioná **Ya hubo atención efectiva**. Indicá la primera acción, el canal y el momento real. El sistema guarda dos hechos. Si ambos ocurrieron en el mismo minuto y se conoce el orden, la pantalla muestra cero minutos a esa resolución.

**Duda.** En una ficha elegí **Marcar duda** y seleccioná **Posible duplicado**. Abrí **En revisión** y usá **Revisar duda** cuando el titular haya aclarado el caso. Quitar la marca devuelve la ficha a la bandeja que corresponde según exista H2. Esta acción por sí sola no fusiona registros ni corrige horas.

**Cierre.** En **Jornada** o **Mi jornada** indicá la cobertura del día. Probá **Cobertura parcial** y volvé a abrir el cierre. Si el perfil ya registró un arribo del día, la opción de cero pedidos debe producir una advertencia.

El cambio de perfil ensaya el recorrido en un solo navegador. El control de acceso real se comprobará con cuentas independientes.

[Ver pruebas y criterios de validación →](09-validacion.md)

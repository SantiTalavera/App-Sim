[App-Sim](../README.md) / 01

# Contexto y alcance

Una persona pide el precio de una propiedad a través de un portal. La oficina recibe un aviso y deriva el pedido. El asesor responde desde su teléfono. En los registros de trabajo pueden quedar varias marcas de ese recorrido, aunque se trate de una sola consulta. También puede ocurrir que la única respuesta útil esté en un canal que el sistema de gestión comercial (CRM) no registra.

El trabajo final de Simulación de Sistemas estudia la recepción y la primera atención de consultas en una organización inmobiliaria argentina. El primer problema de ingeniería consiste en **obtener observaciones comparables**. Para estimar la demanda hay que distinguir un pedido de una señal de interés. Para medir la atención hay que reconocer cuándo una persona comenzó a resolverlo.

## Qué queremos aprender

- **Demanda.** ¿Cuándo ingresan pedidos nuevos y qué separación hay entre arribos consecutivos en períodos con observación continua?
- **Atención.** ¿Cuánto tiempo calendario transcurre hasta la primera intervención humana efectiva? ¿En cuántos casos se puede determinar ese tiempo?
- **Calidad de la captura.** ¿Qué consultas se omiten, se duplican o se clasifican de manera distinta según el participante?

La frontera de la medición comienza en la primera comunicación verificable de una necesidad y termina con la primera atención humana efectiva. El seguimiento comercial puede continuar después. El cierre de una venta, por ejemplo, no interviene en la duración estudiada.

## Cómo surgió el instrumento

El relevamiento combinó entrevistas, revisión de registros exportables e inspección de pantallas. Se encontraron dos dificultades que afectan el diseño. Un aviso puede producirse antes de que alguien envíe un pedido. Una respuesta por otro canal puede quedar fuera del historial disponible. Por eso la persona que recibe el pedido registra el arribo y quien lo atiende completa la misma ficha.

El [piloto propuesto](04-protocolo-de-medicion.md) busca probar si ese procedimiento resulta viable en las cuentas participantes. La participación voluntaria y las diferencias de cobertura limitan la generalización de los resultados. La aplicación aún no aporta estimaciones de demanda, demora o capacidad del sistema real.

## Cómo leer esta documentación

Se distinguen los hallazgos del relevamiento, las reglas adoptadas para medir, las propuestas que requieren validación y el comportamiento que hoy puede ejecutarse. Las referencias A, B, C y D corresponden respectivamente a definiciones operacionales, factibilidad de fuentes, diseño del protocolo y construcción del instrumento.

La documentación pública sintetiza decisiones del estudio. Los registros originales y la evidencia de campo permanecen bajo acceso restringido. Las pantallas y los casos de prueba utilizan ejemplos ficticios.

[Continuar con el modelo conceptual →](02-modelo-conceptual.md)

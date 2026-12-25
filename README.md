# App-Sim

Proyecto de aplicación web progresiva para la toma controlada de datos en la atención de consultas inmobiliarias.

Prototipo navegable de D02 para el TFI de Simulación. Permite ensayar el registro de arribos, las derivaciones y la primera atención humana efectiva (H2). Solo admite ejemplos ficticios. La selección de perfil simula una bandeja de trabajo local, sin autenticación ni permisos reales.

## Probar las pantallas

1. Desde **Oficina**, cargá una consulta y anotá su código. Usá la hora real de llegada, incluso si la registrás más tarde.
2. Elegí **Derivar** y seleccioná **Asesor R07**. Marcá el aviso solo si se emitió al hacer el pase. Ese acuse (H1) mantiene la espera abierta.
3. Cambiá al perfil de R07 desde el selector junto al nombre. Buscá el código y usá **Registrar atención** cuando se dé información, se pida una aclaración necesaria o se inicie una gestión.
4. En **Historial**, revisá la secuencia y la demora. Un arribo a las 10:00 con pase a las 10:02 y H2 a las 10:25 debe dar 25 minutos incluso si se carga a las 11:00.
5. Probá **Marcar duda**, la bandeja **En revisión** y **Mi jornada**. Para recuperar los ejemplos iniciales, usá **Cómo probar** y **Reiniciar demo**.

## Desarrollo

Usá Node.js 22.12 o superior y npm.

```sh
git clone https://github.com/SantiTalavera/App-Sim.git
cd App-Sim
```

Desde la carpeta del repositorio, instalá las dependencias e iniciá el entorno de desarrollo.

```sh
npm ci
npm run dev
```

Para probar el archivo de distribución, ejecutá los siguientes comandos. La instalación de Chromium se realiza una vez. También se puede indicar un navegador ya instalado mediante la variable CHROMIUM_PATH.

```sh
npm run build
npx playwright install chromium
npm test
```

El archivo autónomo `dist/index.html` contiene la interfaz, los iconos y las fuentes. Puede abrirse en un navegador sin un servidor. El prototipo guarda los ejemplos en el almacenamiento del navegador cuando está disponible. Para cambiar de perfil usá la misma pestaña. Una copia abierta en otro equipo no se sincroniza.

## Límites del ensayo

- El código secuencial facilita la demostración. La implementación usará identificadores únicos y accesos por participante.
- Las horas se expresan en horario argentino. El cierre diario es una selección resumida por perfil. Las horas inciertas, la cobertura por tramos, la censura y la conciliación requieren el protocolo completo antes del piloto.
- Quedan por implementar el servidor, los permisos, las correcciones auditables, los reintentos seguros y la exportación. El prototipo funciona sin acceder a un CRM ni leer conversaciones.
- No subir archivos de terceros, capturas de clientes, credenciales ni exportaciones. Usar únicamente casos ficticios. La validación con teléfonos físicos y la medición del esfuerzo por episodio siguen pendientes.

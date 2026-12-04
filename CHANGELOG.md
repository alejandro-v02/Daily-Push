# Registro de cambios

Todos los cambios importantes de Daily Push se anotan en este archivo.
El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [Sin publicar]

### Agregado

- Proyecto base de la extensión en TypeScript.
- Activación automática al terminar de arrancar VS Code.
- Comando `Daily Push: Revisar mi racha ahora` (`dailyPush.revisarAhora`).
- Indicador de racha en la barra de estado, con tooltip, clic y singular/plural.
- Opciones de configuración `dailyPush.horaRecordatorio`, `dailyPush.horaUltimoAviso` y `dailyPush.intervaloMinutos`, con valores por defecto si son inválidas.
- Aviso al cambiar la configuración.
- Funciones de fecha y hora local: `fechaLocal`, `parsearHora` y `yaPaso`.
- Pruebas automáticas dentro de VS Code.

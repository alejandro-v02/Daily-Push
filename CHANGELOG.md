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
- Comando `Daily Push: Conectar con GitHub` (`dailyPush.conectar`) con el login de VS Code y el permiso `read:user`.
- Recuperación silenciosa de la sesión de GitHub al arrancar y actualización de la barra cuando la sesión cambia.
- Estado `Conectar racha` en la barra de estado cuando no hay sesión.
- Consulta GraphQL del calendario de contribuciones (`obtenerCalendario`) y lista de días ordenada (`aplanarDias`).
- Errores claros para falta de internet, sesión vencida (401) y errores de GraphQL.
- Cálculo de la racha y de las contribuciones de hoy; si hoy va en 0, se cuenta desde ayer.
- Revisión automática al arrancar, cada `dailyPush.intervaloMinutos` y al cambiar la sesión.
- Estado sin conexión en la barra y espera máxima de 15 segundos para GitHub.
- Recordatorio nocturno y último aviso cuando no hay contribuciones, con opción de posponer 30 minutos y sin repetirse el mismo día.
- `Revisar mi racha ahora` actualiza la barra con tu racha real y muestra un resumen, o explica por qué no pudo (sin sesión, sesión vencida, sin internet).

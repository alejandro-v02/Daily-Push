# Registro de cambios

Todos los cambios importantes de Daily Push se anotan en este archivo.
El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [Sin publicar]

### Agregado

- `Revisar mi racha ahora` dice si el commit de rescate está activado, a qué hora y en qué repositorio.

### Corregido

- El commit de rescate ya no puede publicar tus commits sin `push`: si los hay, no actúa y te lo dice.
- El commit de rescate ya no deja un commit suelto cuando tu copia está atrasada respecto a GitHub.

## [0.2.0]

### Agregado

- Commit de rescate opcional (`Daily Push: Activar commit de rescate`): a la hora `dailyPush.horaRescate`, si hoy sigues en 0 y tienes racha, hace 1 commit de un solo archivo (`.daily-push/rescate.txt`) con la hora real en el repositorio autorizado y lo sube a `main`. Desactivado por defecto, una vez al día y siempre avisando.
- Opción `dailyPush.metaDiaria` (1 a 10, por defecto 1): la barra muestra el avance de hoy (`2/5`) y un visto al cumplirla; el tooltip indica el nivel, constante (1 a 4) o intensivo (5 a 10).

## [0.1.0]

### Agregado

- Guía para publicar en el Marketplace (`docs/publicar.md`) y script `npm run publicar`, que corre las pruebas antes.
- Precio, preguntas y más palabras clave en el manifiesto, con pruebas que validan editor, versión, categorías y enlaces antes de publicar.
- Licencia MIT y empaquetado como `.vsix` con `npm run package`.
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
- Lectura del estado de Git a través de la extensión Git de VS Code: commits sin `push`, ramas sin publicar y cambios sin commitear.
- Los avisos mencionan lo pendiente y ofrecen **Hacer push**, **Publicar rama** o **Ver cambios**; tras un push se vuelve a revisar la racha.
- El tooltip de la barra de estado muestra lo pendiente en Git.
- `Revisar mi racha ahora` actualiza la barra con tu racha real y muestra un resumen, o explica por qué no pudo (sin sesión, sesión vencida, sin internet).
- Sección del README "Si tu racha no coincide con tu perfil" con las reglas de GitHub que explican las diferencias.

- Comando `Daily Push: Ideas para un commit` (`dailyPush.ideas`): busca `TODO` y `FIXME` en el proyecto, los muestra en un selector y abre el elegido en su línea.
- Detección de `TODO` y `FIXME` solo dentro de comentarios, con autor opcional (`TODO(alex): ...`), límites de archivos y tareas, y sin leer binarios ni carpetas generadas.

- Ideas generales cuando no hay `TODO` ni `FIXME`: crear un README, agregar `.gitignore` o licencia si faltan, y cinco tareas pequeñas que siempre aplican.
- Creación de `README.md` con una plantilla en español; nunca sobrescribe uno existente.

- Fondo de advertencia en la barra de estado cuando tienes racha, hoy sigues en 0 y ya pasó la hora del recordatorio; se quita solo al contribuir.
- El tooltip de la barra explica el riesgo y muestra a qué hora fue la última revisión.
- Logo de una llama verde con el símbolo de Git (`images/DailyPush-Logo.png`) e ícono de 256×256 (`images/icon.png`) generado con `scripts/generar-icono.ps1`.
- Metadatos del paquete: editor, ícono, banner (negro de GitHub), repositorio, página de incidencias y palabras clave.

### Cambiado

- El botón **Ideas para un commit** de los avisos ahora abre el selector de ideas en lugar de mostrar una sugerencia fija.

### Corregido

- Un `TODO` escrito dentro de una cadena de texto ya no aparece como tarea.
- Si las horas de los avisos están al revés, se intercambian para que salgan los dos.
- El límite de consultas y las caídas de GitHub se explican con palabras.
- Con la sesión vencida, la barra muestra `Reconectar racha` y el clic pide una sesión nueva.
- Al arrancar, la extensión espera (hasta 5 segundos) a que Git termine de cargar antes de leer su estado, para no mostrar "nada pendiente" por error.
- Una revisión superada por otra más reciente ya no dispara recordatorios con datos viejos.

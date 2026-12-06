# Daily Push

Daily Push es una extensión de VS Code que te avisa en la noche si no has subido nada a GitHub y te ayuda a hacer un commit real.

## Estado del proyecto

Daily Push se construye día a día. Hoy ya funciona:

- Se activa sola al abrir VS Code.
- El comando **Daily Push: Revisar mi racha ahora**.
- Un indicador de racha en la barra de estado, con tooltip y clic.
- Inicio de sesión con GitHub mediante el login de VS Code.
- Consulta de tu calendario de contribuciones a la API GraphQL de GitHub.
- Tres opciones de configuración (horas de los avisos e intervalo de revisión), validadas.
- Funciones de fecha y hora local (`fechaLocal`, `parsearHora`, `yaPaso`).
- Pruebas automáticas dentro de VS Code.

Todavía no hace:

- Calcular tu racha real y mostrarla en la barra de estado (día 10).
- Avisarte por la noche (días 11 y 12).
- Revisar tus commits sin `push` (día 13).
- Sugerirte ideas de commits reales (días 15 y 16).

## Cómo ejecutar la extensión en desarrollo

Necesitas Node.js 20 o superior, Git y VS Code 1.146 o superior.

1. Instala las dependencias:

   ```bash
   npm install
   ```

2. Abre la carpeta del proyecto en VS Code y pulsa `F5`. Se abre la ventana **Extension Development Host**.
3. En esa ventana, abre la paleta de comandos (`Ctrl+Shift+P`) y ejecuta **Daily Push: Revisar mi racha ahora**. Por ahora solo muestra el mensaje "Revisando...".
4. Si cambias el código, recarga la ventana de pruebas con `Ctrl+R`.

## Conexión con GitHub

Daily Push usa el inicio de sesión de GitHub que ya trae VS Code. No tienes que crear ni copiar tokens.

1. Abre la paleta de comandos (`Ctrl+Shift+P`) y ejecuta **Daily Push: Conectar con GitHub**, o haz clic en `Conectar racha` en la barra de estado.
2. VS Code abre el navegador para que autorices con tu cuenta.
3. Al terminar aparece el mensaje `Conectado como <tu usuario>`.

Detalles:

- **Permiso mínimo:** solo se pide `read:user`, para leer tu perfil y tu calendario de contribuciones.
- **El token no se guarda en el proyecto:** lo guarda y lo entrega VS Code. La extensión nunca lo escribe en disco ni en la configuración.
- **Al abrir VS Code** recupera tu sesión sin mostrar ninguna ventana. Si no hay sesión, la barra muestra `Conectar racha`.
- **Si abres o cierras sesión** desde el menú de cuentas de VS Code, la barra se actualiza sola.
- **Si cancelas el login** aparece un aviso y puedes volver a intentarlo.

## Consulta de contribuciones

Con la sesión iniciada, **Daily Push: Revisar mi racha ahora** consulta tu calendario de contribuciones a la [API GraphQL de GitHub](https://docs.github.com/en/graphql) y muestra en la consola de depuración los últimos 7 días, cada uno con su fecha y su cantidad de contribuciones.

Para verlo: pulsa `F5`, conecta con GitHub, ejecuta el comando y abre **Debug Console**.

- El token solo se envía a `api.github.com`, y nunca se imprime ni se guarda.
- Si no hay internet, si la sesión venció o si GitHub devuelve un error, el mensaje queda en la consola en lugar de romper la extensión.

> **Nota:** la barra de estado todavía muestra números inventados. La racha real se calcula en el Día 10.

## Barra de estado

Al arrancar VS Code aparece a la izquierda de la barra de estado el indicador `🔥 Racha: ?` (o `Conectar racha` si no hay sesión de GitHub). Al pasar el cursor muestra un tooltip, y al hacer clic ejecuta **Daily Push: Revisar mi racha ahora**.

Cuando recibe datos, el texto pasa a `🔥 12 días` y el tooltip detalla la racha y las contribuciones de hoy, con singular y plural correctos (`1 día`, `1 contribución`).

> **Nota:** por ahora el comando usa números inventados para probar la barra. Los datos reales de GitHub llegan en los días 8 al 10 del plan.

## Configuración

Abre los ajustes (`Ctrl+,`) y busca "Daily Push", o edita `settings.json`:

| Opción | Por defecto | Qué hace |
| --- | --- | --- |
| `dailyPush.horaRecordatorio` | `"20:00"` | Hora del primer aviso si hoy no tienes contribuciones (`HH:MM`, 24 horas) |
| `dailyPush.horaUltimoAviso` | `"21:30"` | Hora del último aviso del día |
| `dailyPush.intervaloMinutos` | `10` | Cada cuántos minutos se revisa tu racha (mínimo 1) |

Si escribes a mano un valor inválido en `settings.json`, Daily Push usa el valor por defecto de esa opción. Al cambiar cualquier opción, la extensión muestra un mensaje con los valores actuales.

## Estructura del proyecto

```text
src/
├── extension.ts      Punto de entrada: activa la extensión y registra comandos
├── barraEstado.ts    Indicador de racha en la barra de estado
├── configuracion.ts  Lectura y validación de las opciones dailyPush.*
├── tiempo.ts         Fecha local, lectura de horas HH:MM y yaPaso
├── github.ts         Sesión de GitHub y consulta del calendario de contribuciones
├── git.ts            Estado del Git local (en construcción)
├── ideas.ts          Ideas para un commit real (en construcción)
└── test/             Pruebas que se ejecutan dentro de VS Code
```

## Pruebas

```bash
npm test
```

Compila, revisa el código con ESLint y ejecuta las pruebas dentro de una copia aislada de VS Code. La primera vez descarga esa copia.

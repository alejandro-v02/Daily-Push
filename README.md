# Daily Push

Daily Push es una extensión de VS Code que te avisa en la noche si no has subido nada a GitHub y te ayuda a hacer un commit real.

## Estado del proyecto

Daily Push se construye día a día. Hoy ya funciona:

- Se activa sola al abrir VS Code.
- El comando **Daily Push: Revisar mi racha ahora**.
- Un indicador de racha en la barra de estado, con tooltip y clic.
- Tres opciones de configuración (horas de los avisos e intervalo de revisión), validadas.
- Funciones de fecha y hora local (`fechaLocal`, `parsearHora`, `yaPaso`).
- Pruebas automáticas dentro de VS Code.

Todavía no hace:

- Conectarse a GitHub ni calcular tu racha real (días 8 al 10).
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

## Barra de estado

Al arrancar VS Code aparece a la izquierda de la barra de estado el indicador `🔥 Racha: ?`. Al pasar el cursor muestra un tooltip, y al hacer clic ejecuta **Daily Push: Revisar mi racha ahora**.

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
├── github.ts         Conexión con GitHub (en construcción)
├── git.ts            Estado del Git local (en construcción)
├── ideas.ts          Ideas para un commit real (en construcción)
└── test/             Pruebas que se ejecutan dentro de VS Code
```

## Pruebas

```bash
npm test
```

Compila, revisa el código con ESLint y ejecuta las pruebas dentro de una copia aislada de VS Code. La primera vez descarga esa copia.

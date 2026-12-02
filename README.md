# Daily Push

Daily Push es una extensión de VS Code que te avisa en la noche si no has subido nada a GitHub y te ayuda a hacer un commit real.

## Cómo ejecutar la extensión en desarrollo

Necesitas Node.js 20 o superior, Git y VS Code 1.146 o superior.

1. Instala las dependencias:

   ```bash
   npm install
   ```

2. Abre la carpeta del proyecto en VS Code y pulsa `F5`. Se abre la ventana **Extension Development Host**.
3. En esa ventana, abre la paleta de comandos (`Ctrl+Shift+P`) y ejecuta **Daily Push: Revisar mi racha ahora**. Por ahora solo muestra el mensaje "Revisando...".
4. Si cambias el código, recarga la ventana de pruebas con `Ctrl+R`.

## Configuración

Abre los ajustes (`Ctrl+,`) y busca "Daily Push", o edita `settings.json`:

| Opción | Por defecto | Qué hace |
| --- | --- | --- |
| `dailyPush.horaRecordatorio` | `"20:00"` | Hora del primer aviso si hoy no tienes contribuciones (`HH:MM`, 24 horas) |
| `dailyPush.horaUltimoAviso` | `"21:30"` | Hora del último aviso del día |
| `dailyPush.intervaloMinutos` | `10` | Cada cuántos minutos se revisa tu racha (mínimo 1) |

Si escribes a mano un valor inválido en `settings.json`, Daily Push usa el valor por defecto de esa opción. Al cambiar cualquier opción, la extensión muestra un mensaje con los valores actuales.

## Pruebas

```bash
npm test
```

Compila, revisa el código con ESLint y ejecuta las pruebas dentro de una copia aislada de VS Code. La primera vez descarga esa copia.

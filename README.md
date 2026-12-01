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

# Cómo grabar el GIF de demostración

## Antes de grabar

- Instala la última versión y conéctate con GitHub.
- Usa un tema oscuro, sube el zoom (`Ctrl` + `+`) y cierra paneles que no se usen.
- **Revisa que no se vea nada privado**: repositorios, correos, tokens ni notificaciones.
- Deja un archivo con `// TODO: validar la entrada` para la escena de ideas.

## Guion (unos 20 segundos)

1. La barra con tu racha; pasa el cursor para que salga el tooltip (4 s).
2. `Ctrl+Shift+P` > **Daily Push: Ideas para un commit**, elige el `TODO` y se abre en su línea (8 s).
3. `Ctrl+,`, busca "Daily Push", cambia la meta diaria a 5 y vuelve a ver la barra con `· N/5` (8 s).

## Grabar

En Windows puedes usar [ScreenToGif](https://www.screentogif.com/). Graba solo la ventana de VS Code, a unos 1200 px de ancho y 12 a 15 fotogramas por segundo, y procura que pese menos de 5 MB.

## Publicarlo en el README

1. Guarda el archivo como `images/demo.gif`.
2. En `README.md`, quita las líneas `<!--` y `-->` que rodean a la imagen del GIF.
3. Agrega `images/demo.gif` a `.vscodeignore` para que no engorde el paquete.
4. Ejecuta `npm test` y haz commit.

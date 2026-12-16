# Daily Push

![Logo de Daily Push: una llama verde con el símbolo de Git](images/icon.png)

**No pierdas tu racha de GitHub por olvido.** Daily Push es una extensión de VS Code que muestra tu racha real en la barra de estado, te avisa en la noche si no has subido nada y te ayuda a hacer un commit de verdad.

<!-- GIF de demostración: grábalo siguiendo docs/grabar-gif.md, guárdalo en images/demo.gif y quita los signos de comentario
![Daily Push en acción](images/demo.gif)
-->

## Qué hace

| Función | Qué consigues |
| --- | --- |
| Racha en la barra | Tus días seguidos y las contribuciones de hoy, leídos de tu calendario de GitHub |
| Aviso de riesgo | La barra se pone amarilla si tienes racha y hoy sigues en 0 |
| Recordatorios | Aviso en la noche, con posponer y último aviso, sin repetirse |
| Estado de Git | Detecta commits sin `push`, ramas sin publicar y cambios sin commitear, con botones para resolverlos |
| Ideas para un commit | Lista tus `TODO` y `FIXME`; si no hay, propone tareas y puede crear un README |
| Meta diaria | De 1 a 10 contribuciones, con avance en la barra (`2/5`) |
| Commit de rescate (opcional) | Si se te olvida, hace 1 commit automático en un repositorio que autorizaste |

## Estado del proyecto

Funciona y se instala desde un archivo `.vsix`. **Todavía no está publicada en el Marketplace**: el paquete y la guía para hacerlo están listos.

## Instalar desde el Marketplace

Cuando esté publicada, bastará con buscar **Daily Push** en la vista de Extensiones de VS Code, o ejecutar:

```bash
code --install-extension alejandro-v02.daily-push
```

Mientras tanto, usa el archivo `.vsix`. Los pasos para publicarla están en `docs/publicar.md`.

## Instalar desde un archivo .vsix

Daily Push todavía no está en el Marketplace. Para instalarla en tu VS Code (1.146 o superior):

```bash
npm install
npm run package
code --install-extension daily-push-0.2.0.vsix
```

`npm run package` compila y genera `daily-push-0.2.0.vsix` en la carpeta del proyecto. También puedes instalarlo desde la vista de Extensiones: menú `...` > **Instalar desde VSIX...**. Después recarga la ventana.

Para quitarla: `code --uninstall-extension alejandro-v02.daily-push`.

## Cómo ejecutar la extensión en desarrollo

Necesitas Node.js 20 o superior, Git y VS Code 1.146 o superior.

1. Instala las dependencias:

   ```bash
   npm install
   ```

2. Abre la carpeta del proyecto en VS Code y pulsa `F5`. Se abre la ventana **Extension Development Host**.
3. En esa ventana, abre la paleta de comandos (`Ctrl+Shift+P`) y ejecuta **Daily Push: Revisar mi racha ahora**. Si ya conectaste con GitHub, verás tu racha; si no, un aviso con el botón **Conectar**.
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

## Cómo se calcula tu racha

Con la sesión iniciada, **Daily Push: Revisar mi racha ahora** consulta tu calendario de contribuciones en la [API GraphQL de GitHub](https://docs.github.com/en/graphql), actualiza la barra de estado y muestra un resumen.

- La racha son los días seguidos con al menos una contribución, contando hacia atrás desde hoy.
- Si hoy vas en 0, se cuenta desde ayer: el día todavía no está perdido.
- El token solo se envía a `api.github.com`, y nunca se imprime ni se guarda.
- Si no hay internet, si la sesión venció o si GitHub devuelve un error, aparece un mensaje que lo explica.

Límites a tener en cuenta:

- GitHub entrega el calendario de **un año**, así que una racha más larga se muestra recortada.
- GitHub decide en qué día cuenta cada contribución según su propia zona horaria, así que cerca de la medianoche el número puede variar.

### Si tu racha no coincide con tu perfil

Daily Push muestra lo mismo que el calendario de tu perfil de GitHub, así que si el número te parece raro, casi siempre es una de estas reglas de GitHub:

- **Zona horaria del commit:** cada commit cuenta en el día de la fecha con la que se creó (con su propia zona horaria), no en el día UTC ni en el de tu reloj al hacer `push`. Se comprobó contra el calendario público de un perfil real.
- **Contribuciones privadas:** los commits en repositorios privados solo suman si activas *Include private contributions on my profile* en tu perfil de GitHub.
- **Rama por defecto:** solo cuentan los commits que están en la rama por defecto del repositorio (o en `gh-pages`). Un `push` a otra rama no suma hasta que se fusiona.
- **Correo del commit:** el correo con el que haces el commit debe estar asociado a tu cuenta de GitHub. Si no, el commit no suma aunque esté subido.
- **Forks:** los commits en un fork no cuentan hasta que se fusionan en el repositorio original.
- **Un año de historial:** el calendario solo abarca el último año, así que una racha más larga se corta.

## Barra de estado

Al arrancar VS Code aparece a la izquierda de la barra de estado el indicador `🔥 Racha: ?` (o `Conectar racha` si no hay sesión de GitHub). Al pasar el cursor muestra un tooltip, y al hacer clic ejecuta **Daily Push: Revisar mi racha ahora**.

Cuando recibe datos, el texto pasa a `🔥 12 días` y el tooltip detalla la racha y las contribuciones de hoy, con singular y plural correctos (`1 día`, `1 contribución`).

### Meta diaria

Tu racha de GitHub solo necesita **1** contribución al día, pero puedes proponerte más con `dailyPush.metaDiaria`, de **1 a 10** (1 por defecto; si pones más de 10, se queda en 10):

| Meta | Nivel | La barra muestra |
| --- | --- | --- |
| 1 | constante | `🔥 12 días` (como siempre) |
| 2 a 4 | constante | `🔥 12 días · 2/4` |
| 5 a 10 | intensivo | `🔥 12 días · 3/7` |

Al llegar a la meta aparece un visto (`🔥 12 días · 5/5 ✓`), y el tooltip dice `Meta de hoy cumplida`. El avance sale del calendario de GitHub, así que cuenta **contribuciones reales** y tarda unos minutos en reflejar un push nuevo.

- La meta solo mide lo que haces tú. El único commit que Daily Push puede hacer sola es el [de rescate](#commit-de-rescate-opcional), que es opcional y nunca más de uno al día.
- GitHub cuenta commits, pero también pull requests, issues y revisiones, así que el número puede ser mayor que tus commits.
- Los recordatorios de la noche siguen avisando solo cuando hoy estás en 0, porque eso es lo que protege la racha.
- El máximo es 10 y no hay planes de pago ni límites por cuenta.

### Cuando tu racha está en riesgo

Si ya tienes racha, hoy sigues en 0 y ya pasó `dailyPush.horaRecordatorio`, la barra se pinta con el **fondo de advertencia** de tu tema (amarillo en la mayoría) y el tooltip lo dice: `Hoy no has contribuido: tu racha de 12 días está en juego`. En cuanto GitHub registra una contribución, la próxima revisión quita el fondo.

El tooltip también muestra lo pendiente en Git y a qué hora fue la última revisión (`Actualizado a las 20:30`). Sin racha acumulada no hay nada que perder, así que no se pinta la advertencia.

### Actualización automática

La racha se revisa:

- al abrir VS Code;
- cada `dailyPush.intervaloMinutos` minutos (10 por defecto), y si cambias ese valor se aplica sin reiniciar;
- cuando inicias o cierras sesión de GitHub;
- cuando haces clic en la barra o ejecutas el comando.

Las revisiones automáticas no muestran mensajes: solo actualizan la barra. Si no se puede consultar GitHub (sin internet, sin respuesta en 15 segundos u otro error), la barra muestra `☁ Racha` con el detalle en el tooltip y se reintenta en la siguiente revisión o al hacer clic.

Casos especiales:

| Qué pasa | Qué ves | Qué hace el clic |
| --- | --- | --- |
| La sesión de GitHub venció | `Reconectar racha` | Pide una sesión nueva |
| GitHub rechaza la consulta por su límite de uso (403 o 429) | `☁ Racha` con la explicación | Reintenta |
| GitHub está caído (error 500 o mayor) | `☁ Racha` con la explicación | Reintenta |

## Recordatorios

Si hoy no tienes contribuciones, Daily Push te avisa:

| Aviso | Cuándo | Qué dice |
| --- | --- | --- |
| Recordatorio | Desde `dailyPush.horaRecordatorio` (20:00) | Te pregunta si hacemos un commit real |
| Último aviso | Desde `dailyPush.horaUltimoAviso` (21:30) | Te dice cuántos días de racha están en juego |

Los dos mencionan lo que tienes pendiente en Git y ofrecen un botón según el caso, además de **Posponer 30 min**:

| Si tienes... | El botón es... | Qué hace |
| --- | --- | --- |
| Commits sin `push` | **Hacer push** | Ejecuta `git push` y, unos segundos después, vuelve a revisar tu racha |
| Una rama con commits que nunca se publicó | **Publicar rama** | Ejecuta `git publish` y vuelve a revisar tu racha |
| Cambios sin commitear | **Ver cambios** | Abre el control de código fuente de VS Code |
| Nada pendiente | **Ideas para un commit** | Abre el selector de ideas (ver [Ideas para un commit](#ideas-para-un-commit)) |

Si hay varias cosas pendientes, el botón sigue ese orden: primero el push, luego publicar la rama y al final los cambios. Un commit que no se ha subido no suma a tu racha de GitHub.

Todo esto se lee del Git de tu propio VS Code, en local: no se envía nada a ningún sitio. El estado de Git también aparece en el tooltip de la barra (`Git: 2 commits sin push`).

Límites a tener en cuenta:

- Los commits sin `push` se cuentan solo en ramas con rama remota asociada (`upstream`). Una rama nueva sin `upstream` se avisa aparte como "sin publicar".
- Una rama nueva sin commits propios también puede aparecer como "sin publicar".
- Con varias carpetas abiertas, `git push` actúa sobre el repositorio que VS Code elija o te pregunte.

- Cada aviso sale una sola vez al día, aunque reinicies VS Code.
- Si pones las horas al revés (el último aviso antes que el recordatorio), se intercambian.
- Si abres VS Code después de la hora del último aviso, solo sale ese.
- No se avisa sin sesión de GitHub ni sin conexión, porque no se sabe si ya hiciste un commit.
- Los avisos se evalúan en cada revisión automática, así que pueden llegar hasta `dailyPush.intervaloMinutos` minutos después de la hora.
- Solo funcionan mientras VS Code esté abierto.
- Si una revisión se queda atrás porque llegó otra más reciente, su resultado se descarta y no dispara avisos.
- Al arrancar, Daily Push espera hasta 5 segundos a que Git termine de cargar para no creer que no tienes nada pendiente.

Para probarlos sin esperar a la noche: pon `dailyPush.horaRecordatorio` dos minutos adelante y `dailyPush.intervaloMinutos` en `1`. Hace falta que ese día todavía no tengas contribuciones.

## Commit de rescate (opcional)

Para los días en que se te olvida: si llega `dailyPush.horaRescate` (21:00 por defecto), hoy sigues en 0 y tienes una racha que proteger, Daily Push hace **1 commit** en un repositorio que tú autorizaste y lo sube a `main`. Está **desactivado** hasta que lo actives.

**Cómo se activa:** `Ctrl+Shift+P` > **Daily Push: Activar commit de rescate**, eliges la carpeta del repositorio y confirmas en un cuadro que explica lo que va a hacer. Para quitarlo: **Daily Push: Desactivar commit de rescate**.

**Qué hace exactamente:**
- Agrega una línea a `.daily-push/rescate.txt` y hace commit **solo de ese archivo**, aunque tengas otros cambios preparados o a medias (siguen como estaban).
- Usa la hora real: el commit dice `chore: commit automático de Daily Push (2026-12-16)`. Nunca usa fechas pasadas.
- Si en ese repositorio tienes **commits sin push**, no hace nada y te avisa: subir el suyo publicaría también los tuyos.
- Si tu copia está atrasada respecto a GitHub (subiste algo desde otro equipo), no hace commit y te pide un `pull`.
- Sube a `origin main` sin forzar nada. Si no se puede subir, el commit queda en tu equipo y te avisa para que hagas push luego.
- Actúa una sola vez al día y te avisa siempre que lo hace.

**Qué hay que tener claro:**
- Es un commit automático, **no trabajo tuyo**. Mantiene la racha, pero no demuestra que programaste ese día. Úsalo en un repositorio tuyo, sin sorpresas.
- **Solo funciona si tu computador está encendido, con VS Code abierto e internet.** Si no hay luz o datos, la extensión no puede hacer nada.
- Solo repositorios que estén en la rama `main`, con remoto `origin` y con `user.email` configurado: para que GitHub lo cuente, ese correo debe estar asociado a tu cuenta.
- No actúa si no tienes racha (no hay nada que proteger) ni si hoy ya contribuiste.
- Si el repositorio es privado, GitHub solo lo cuenta si activaste *Include private contributions on my profile*.

## Ideas para un commit

**Daily Push: Ideas para un commit** (`dailyPush.ideas`, desde la paleta de comandos) busca comentarios `TODO` y `FIXME` en las carpetas que tienes abiertas y los muestra en un selector. Al elegir uno, abre el archivo en esa línea: un buen commit pequeño para hoy.

- Cuenta solo si la etiqueta va en mayúsculas dentro de un comentario (`//`, `/* */`, `*`, `#`, `<!-- -->` o `--`). Una variable `todos` o un ejemplo escrito dentro de una cadena (`'// TODO: algo'`) no cuenta. La excepción son las cadenas de varias líneas, que no se detectan.
- Entiende `TODO: algo`, `TODO algo`, `TODO(alex): algo` y `FIXME - algo`.
- Los `FIXME` salen primero, y luego por archivo y línea.
- Busca solo en archivos de código y texto (`.ts`, `.js`, `.py`, `.md`, `.json`...), y deja fuera `node_modules`, `.git`, `out`, `dist`, `build` y otras carpetas generadas.
- Todo se lee en local, dentro de VS Code: no se envía nada a ningún sitio.

Límites a tener en cuenta:

- Revisa hasta 500 archivos de hasta 200 KB y muestra hasta 100 tareas; si hay más, el título del selector dice "primeras 100".
- Sin carpeta abierta solo muestra un aviso, porque no hay dónde buscar.

### Cuando no hay TODO ni FIXME

Se abre otro selector con ideas generales para un commit pequeño:

| Idea | Cuándo sale | Qué pasa al elegirla |
| --- | --- | --- |
| Crear un README | Si la carpeta no tiene `README` | Crea `README.md` con una plantilla y lo abre |
| Agregar un `.gitignore` | Si no existe | Muestra la idea con su explicación |
| Agregar una licencia | Si no hay `LICENSE` | Muestra la idea con su explicación |
| Documentar una función, escribir un test pequeño, mejorar un mensaje de error, renombrar algo confuso, borrar código sin usar | Siempre | Muestra la idea con su explicación |

- El README se crea en la primera carpeta abierta, con el nombre de la carpeta como título, y **nunca sobrescribe**: si ya existe uno, solo lo abre.
- Las ideas que no se pueden hacer solas solo te dan la pista; el cambio lo haces tú.
- El mismo selector se abre desde el botón **Ideas para un commit** de los avisos.

## Configuración

Abre los ajustes (`Ctrl+,`) y busca "Daily Push", o edita `settings.json`:

| Opción | Por defecto | Qué hace |
| --- | --- | --- |
| `dailyPush.horaRecordatorio` | `"20:00"` | Hora del primer aviso si hoy no tienes contribuciones (`HH:MM`, 24 horas) |
| `dailyPush.horaUltimoAviso` | `"21:30"` | Hora del último aviso del día |
| `dailyPush.intervaloMinutos` | `10` | Cada cuántos minutos se revisa tu racha (mínimo 1) |
| `dailyPush.metaDiaria` | `1` | Contribuciones reales que quieres hacer cada día, de 1 a 10 |
| `dailyPush.horaRescate` | `"21:00"` | Hora desde la que actúa el commit de rescate, si lo activaste |

Si escribes a mano un valor inválido en `settings.json`, Daily Push usa el valor por defecto de esa opción. Al cambiar cualquier opción, la extensión muestra un mensaje con los valores actuales.

## Estructura del proyecto

```text
src/
├── extension.ts      Punto de entrada: activa la extensión y registra comandos
├── barraEstado.ts    Indicador de racha en la barra de estado
├── configuracion.ts  Lectura y validación de las opciones dailyPush.*
├── tiempo.ts         Fecha local, lectura de horas HH:MM y yaPaso
├── github.ts         Sesión de GitHub y consulta del calendario de contribuciones
├── racha.ts          Cálculo de la racha y de las contribuciones de hoy
├── revision.ts       Una revisión completa: sesión, consulta y barra
├── temporizador.ts   Repite la revisión cada pocos minutos
├── avisos.ts         Recordatorios, posponer y último aviso
├── git.ts            Estado del Git local: commits sin push, ramas sin publicar y cambios
├── ideas.ts          Ideas para un commit real: TODO y FIXME, ideas generales y sus selectores
├── readme.ts         Plantilla de README y su creación sin sobrescribir
├── meta.ts           Meta diaria de 1 a 10 y sus niveles
├── rescate.ts        Commit de rescate: reglas, validación y commit de un solo archivo
└── test/             Pruebas que se ejecutan dentro de VS Code
images/DailyPush-Logo.png   Logo original (2048×2048); no va dentro del paquete
images/icon.png             Ícono de la extensión (256×256), generado a partir del logo
scripts/generar-icono.ps1   Regenera el ícono en Windows: `powershell -File scripts/generar-icono.ps1`
```

## Cómo está hecha

- **TypeScript** sobre la API de VS Code, sin dependencias en tiempo de ejecución.
- **GitHub GraphQL** para el calendario de contribuciones. El inicio de sesión lo gestiona VS Code con el permiso mínimo `read:user`; la extensión no guarda el token.
- **Git local** mediante la extensión Git integrada de VS Code. El commit de rescate llama a `git` sin shell y solo sobre un archivo propio.
- **Pruebas** con `@vscode/test-cli` dentro de un VS Code aislado. Las partes externas (GitHub, reloj, avisos) se reemplazan por versiones simuladas, y el rescate se prueba con repositorios de git reales.

Decisiones que se tomaron:

- La fecha se calcula en hora local y no en UTC, para no equivocarse de día cerca de la medianoche.
- Una revisión superada por otra más reciente se descarta, para no avisar con datos viejos.
- Ningún error interrumpe tu trabajo: sin conexión o con la sesión vencida, la barra lo dice y ofrece reintentar o reconectar.
- El commit de rescate está apagado por defecto, pide permiso sobre un solo repositorio y usa la hora real.

## Licencia

[MIT](LICENSE).

## Pruebas

```bash
npm test
```

Compila, revisa el código con ESLint y ejecuta las pruebas dentro de una copia aislada de VS Code. La primera vez descarga esa copia.

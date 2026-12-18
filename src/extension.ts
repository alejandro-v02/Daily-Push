import * as vscode from 'vscode';
import { Avisos } from './avisos';
import { contribucionesEnTexto, crearBarraEstado, diasEnTexto } from './barraEstado';
import { leerConfiguracion } from './configuracion';
import { iniciarSesion } from './github';
import { progresoEnTexto } from './meta';
import {
	ARCHIVO_RESCATE,
	describirRescate,
	evaluarRescate,
	guardarRepositorio,
	RAMA_RESCATE,
	ResultadoRescate,
	validarRepositorio,
} from './rescate';
import { mostrarIdeas } from './ideas';
import { revisar } from './revision';
import { iniciarTemporizador } from './temporizador';

// La extensión se activa sola cuando VS Code termina de arrancar (onStartupFinished)
export function activate(context: vscode.ExtensionContext) {
	console.log('Daily Push activo con la configuración:', leerConfiguracion());

	const barra = crearBarraEstado();

	// Revisión automática: actualiza la barra y, si hay datos, evalúa los recordatorios.
	// Sin sesión o sin conexión no se avisa, porque no se sabe si ya hiciste un commit.
	// Tampoco con una revisión superada por otra más reciente: sus datos pueden estar viejos.
	const revisarYAvisar = async () => {
		const resultado = await revisar(barra);
		if (resultado.tipo === 'ok' && resultado.vigente) {
			avisos.evaluar(resultado, leerConfiguracion(), resultado.git);
			rescatar(resultado.racha, resultado.hoy);
		}
	};

	// Commit de rescate: solo actúa si el usuario autorizó un repositorio (ver los comandos de abajo)
	const rescatar = async (racha: number, hoy: number) => {
		const resultado = await evaluarRescate({
			memoria: context.globalState,
			racha,
			hoy,
			horaRescate: leerConfiguracion().horaRescate,
		});
		if (resultado) {
			avisarRescate(resultado);
			if (resultado.tipo === 'ok') {
				clearTimeout(revisionTrasPush);
				revisionTrasPush = setTimeout(revisarYAvisar, 5_000);
			}
		}
	};

	// Tras un push hecho desde el aviso, GitHub tarda unos segundos en reflejarlo en el calendario
	let revisionTrasPush: ReturnType<typeof setTimeout> | undefined;

	// globalState conserva qué avisos ya salieron aunque se reinicie VS Code
	const avisos = new Avisos({
		memoria: context.globalState,
		despuesDePush: () => {
			clearTimeout(revisionTrasPush);
			revisionTrasPush = setTimeout(revisarYAvisar, 5_000);
		},
	});

	// Revisa al arrancar; usa una sesión que ya exista y nunca abre el login por su cuenta
	revisarYAvisar();

	// Y vuelve a revisar cada pocos minutos
	const nuevoTemporizador = () =>
		iniciarTemporizador(revisarYAvisar, leerConfiguracion().intervaloMinutos);
	let temporizador = nuevoTemporizador();

	// El id del comando debe coincidir con el declarado en package.json
	const revisarAhora = vscode.commands.registerCommand('dailyPush.revisarAhora', async () => {
		const resultado = await revisar(barra);
		if (resultado.tipo === 'sin-sesion') {
			// Sin await: el comando no debe quedarse esperando a que respondas el aviso
			vscode.window
				.showWarningMessage('Daily Push: conecta con GitHub para ver tu racha.', 'Conectar')
				.then((opcion) => {
					if (opcion === 'Conectar') {
						vscode.commands.executeCommand('dailyPush.conectar');
					}
				});
		} else if (resultado.tipo === 'error') {
			vscode.window.showErrorMessage(`Daily Push: ${resultado.mensaje}`);
		} else {
			const { metaDiaria } = leerConfiguracion();
			const meta = metaDiaria > 1 ? ` Meta: ${progresoEnTexto(resultado.hoy, metaDiaria)}.` : '';
			vscode.window.showInformationMessage(
				`Daily Push: racha de ${diasEnTexto(resultado.racha)}. Hoy: ${contribucionesEnTexto(resultado.hoy)}.${meta} ${describirRescate(context.globalState, leerConfiguracion().horaRescate)}`
			);
		}
	});

	// Abre el login de GitHub de VS Code; el token nunca pasa por nuestro código
	const conectar = vscode.commands.registerCommand('dailyPush.conectar', async (renovar?: unknown) => {
		try {
			// Solo la barra en "Reconectar" pasa true
			const sesion = await iniciarSesion(renovar === true);
			vscode.window.showInformationMessage(`Conectado como ${sesion.account.label}`);
		} catch {
			// VS Code rechaza la promesa si el usuario cierra o cancela el login
			vscode.window.showWarningMessage(
				'Daily Push: no se completó la conexión con GitHub. Puedes intentarlo de nuevo desde la barra de estado.'
			);
		}
	});

	// El rescate solo se activa con el permiso explícito del usuario sobre UN repositorio
	const activarRescate = vscode.commands.registerCommand('dailyPush.activarRescate', async () => {
		const carpetas = await vscode.window.showOpenDialog({
			canSelectFiles: false,
			canSelectFolders: true,
			canSelectMany: false,
			openLabel: 'Autorizar este repositorio',
			title: 'Elige el repositorio donde Daily Push puede hacer el commit de rescate',
		});
		const carpeta = carpetas?.[0]?.fsPath;
		if (!carpeta) {
			return;
		}
		const validacion = await validarRepositorio(carpeta);
		if (!validacion.ok) {
			vscode.window.showWarningMessage(`Daily Push: ${validacion.motivo}`);
			return;
		}
		const { horaRescate } = leerConfiguracion();
		const respuesta = await vscode.window.showWarningMessage(
			`¿Autorizas a Daily Push a hacer 1 commit automático al día en "${carpeta}"?`,
			{
				modal: true,
				detail:
					`Si a las ${horaRescate} sigues sin contribuciones y tienes una racha, agregará una línea a ${ARCHIVO_RESCATE}, ` +
					`hará commit solo de ese archivo y lo subirá a la rama ${RAMA_RESCATE}. ` +
					'Usa la hora real: nunca fechas pasadas. Nunca toca otros archivos ni fuerza nada. Puedes desactivarlo cuando quieras.',
			},
			'Autorizar'
		);
		if (respuesta !== 'Autorizar') {
			return;
		}
		await guardarRepositorio(context.globalState, carpeta);
		vscode.window.showInformationMessage(
			`Daily Push: commit de rescate activado en ${carpeta}. Para quitarlo: «Daily Push: Desactivar commit de rescate».`
		);
	});

	const desactivarRescate = vscode.commands.registerCommand('dailyPush.desactivarRescate', async () => {
		await guardarRepositorio(context.globalState, undefined);
		vscode.window.showInformationMessage('Daily Push: commit de rescate desactivado.');
	});

	// Lista los TODO y FIXME del proyecto para elegir qué convertir en un commit
	const ideas = vscode.commands.registerCommand('dailyPush.ideas', () => mostrarIdeas());

	// Si el usuario abre o cierra sesión de GitHub (por ejemplo desde el menú de cuentas), vuelve a revisar
	const alCambiarSesion = vscode.authentication.onDidChangeSessions((evento) => {
		if (evento.provider.id === 'github') {
			revisarYAvisar();
		}
	});

	// Avisa cuando el usuario cambia alguna opción de Daily Push
	const alCambiarConfiguracion = vscode.workspace.onDidChangeConfiguration((evento) => {
		if (!evento.affectsConfiguration('dailyPush')) {
			return;
		}

		// El intervalo anterior sigue corriendo hasta que se reemplaza
		if (evento.affectsConfiguration('dailyPush.intervaloMinutos')) {
			temporizador.dispose();
			temporizador = nuevoTemporizador();
		}

		const { horaRecordatorio, horaUltimoAviso, intervaloMinutos, metaDiaria } = leerConfiguracion();
		vscode.window.showInformationMessage(
			`Daily Push: recordatorio a las ${horaRecordatorio}, último aviso a las ${horaUltimoAviso}, revisión cada ${intervaloMinutos} min, meta de ${metaDiaria} al día.`
		);
	});

	// Lo guardado en subscriptions se libera cuando la extensión se desactiva
	context.subscriptions.push(
		barra,
		// Libera el temporizador vigente, aunque se haya reemplazado
		{ dispose: () => temporizador.dispose() },
		{ dispose: () => clearTimeout(revisionTrasPush) },
		revisarAhora,
		conectar,
		ideas,
		activarRescate,
		desactivarRescate,
		alCambiarSesion,
		alCambiarConfiguracion
	);
}

/** Cuenta al usuario lo que hizo el commit de rescate, para que nada pase en silencio. */
function avisarRescate(resultado: ResultadoRescate): void {
	if (resultado.tipo === 'ok') {
		vscode.window.showInformationMessage(
			'Daily Push: hoy no tenías contribuciones, así que hizo 1 commit de rescate y lo subió a main. Es un commit automático, no trabajo tuyo.'
		);
	} else if (resultado.tipo === 'no-subido') {
		vscode.window.showWarningMessage(
			`Daily Push: el commit de rescate se hizo en tu equipo pero no se pudo subir (${resultado.mensaje}). Haz push cuando tengas conexión.`
		);
	} else if (resultado.tipo === 'omitido') {
		vscode.window.showWarningMessage(`Daily Push: no se hizo el commit de rescate. ${resultado.motivo}`);
	} else {
		vscode.window.showErrorMessage(`Daily Push: falló el commit de rescate. ${resultado.mensaje}`);
	}
}

export function deactivate() {}

import * as vscode from 'vscode';
import { Avisos } from './avisos';
import { contribucionesEnTexto, crearBarraEstado, diasEnTexto } from './barraEstado';
import { leerConfiguracion } from './configuracion';
import { iniciarSesion } from './github';
import { progresoEnTexto } from './meta';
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
				`Daily Push: racha de ${diasEnTexto(resultado.racha)}. Hoy: ${contribucionesEnTexto(resultado.hoy)}.${meta}`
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
		alCambiarSesion,
		alCambiarConfiguracion
	);
}

export function deactivate() {}

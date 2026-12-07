import * as vscode from 'vscode';
import {
	actualizarBarra,
	contribucionesEnTexto,
	crearBarraEstado,
	diasEnTexto,
	mostrarConectar,
	mostrarSinDatos,
} from './barraEstado';
import { leerConfiguracion } from './configuracion';
import { aplanarDias, iniciarSesion, obtenerCalendario, recuperarSesion } from './github';
import { calcularRacha, contribucionesHoy, mapaDeDias } from './racha';

// La extensión se activa sola cuando VS Code termina de arrancar (onStartupFinished)
export function activate(context: vscode.ExtensionContext) {
	console.log('Daily Push activo con la configuración:', leerConfiguracion());

	const barra = crearBarraEstado();

	// Al arrancar solo recupera una sesión que ya exista; nunca abre el login por su cuenta
	sincronizarBarra(barra);

	// El id del comando debe coincidir con el declarado en package.json
	const revisarAhora = vscode.commands.registerCommand('dailyPush.revisarAhora', async () => {
		const sesion = await recuperarSesion();
		if (!sesion) {
			// Sin await: el comando no debe quedarse esperando a que respondas el aviso
			vscode.window
				.showWarningMessage('Daily Push: conecta con GitHub para ver tu racha.', 'Conectar')
				.then((opcion) => {
					if (opcion === 'Conectar') {
						vscode.commands.executeCommand('dailyPush.conectar');
					}
				});
			return;
		}

		try {
			const mapa = mapaDeDias(aplanarDias(await obtenerCalendario(sesion.accessToken)));
			const racha = calcularRacha(mapa);
			const hoy = contribucionesHoy(mapa);
			actualizarBarra(barra, racha, hoy);
			vscode.window.showInformationMessage(
				`Daily Push: racha de ${diasEnTexto(racha)}. Hoy: ${contribucionesEnTexto(hoy)}.`
			);
		} catch (error) {
			const detalle = error instanceof Error ? error.message : String(error);
			vscode.window.showErrorMessage(`Daily Push: ${detalle}`);
		}
	});

	// Abre el login de GitHub de VS Code; el token nunca pasa por nuestro código
	const conectar = vscode.commands.registerCommand('dailyPush.conectar', async () => {
		try {
			const sesion = await iniciarSesion();
			vscode.window.showInformationMessage(`Conectado como ${sesion.account.label}`);
		} catch {
			// VS Code rechaza la promesa si el usuario cierra o cancela el login
			vscode.window.showWarningMessage(
				'Daily Push: no se completó la conexión con GitHub. Puedes intentarlo de nuevo desde la barra de estado.'
			);
		}
	});

	// Si el usuario abre o cierra sesión de GitHub (por ejemplo desde el menú de cuentas), actualiza la barra
	const alCambiarSesion = vscode.authentication.onDidChangeSessions((evento) => {
		if (evento.provider.id === 'github') {
			sincronizarBarra(barra);
		}
	});

	// Avisa cuando el usuario cambia alguna opción de Daily Push
	const alCambiarConfiguracion = vscode.workspace.onDidChangeConfiguration((evento) => {
		if (!evento.affectsConfiguration('dailyPush')) {
			return;
		}

		const { horaRecordatorio, horaUltimoAviso, intervaloMinutos } = leerConfiguracion();
		vscode.window.showInformationMessage(
			`Daily Push: recordatorio a las ${horaRecordatorio}, último aviso a las ${horaUltimoAviso}, revisión cada ${intervaloMinutos} min.`
		);
	});

	// Lo guardado en subscriptions se libera cuando la extensión se desactiva
	context.subscriptions.push(barra, revisarAhora, conectar, alCambiarSesion, alCambiarConfiguracion);
}

/** Ajusta la barra según haya o no una sesión de GitHub. */
async function sincronizarBarra(barra: vscode.StatusBarItem): Promise<void> {
	const sesion = await recuperarSesion();
	if (sesion) {
		mostrarSinDatos(barra);
	} else {
		mostrarConectar(barra);
	}
}

export function deactivate() {}

import * as vscode from 'vscode';
import { actualizarBarra, crearBarraEstado, mostrarConectar, mostrarSinDatos } from './barraEstado';
import { leerConfiguracion } from './configuracion';
import { aplanarDias, iniciarSesion, obtenerCalendario, recuperarSesion } from './github';

// La extensión se activa sola cuando VS Code termina de arrancar (onStartupFinished)
export function activate(context: vscode.ExtensionContext) {
	console.log('Daily Push activo con la configuración:', leerConfiguracion());

	const barra = crearBarraEstado();

	// Al arrancar solo recupera una sesión que ya exista; nunca abre el login por su cuenta
	sincronizarBarra(barra);

	// El id del comando debe coincidir con el declarado en package.json
	const revisarAhora = vscode.commands.registerCommand('dailyPush.revisarAhora', async () => {
		vscode.window.showInformationMessage('Revisando...');
		// Números inventados: se reemplazan por los reales de GitHub en el Día 10
		actualizarBarra(barra, 12, 0);

		const sesion = await recuperarSesion();
		if (!sesion) {
			console.log('Daily Push: conecta con GitHub para consultar tus contribuciones.');
			return;
		}

		try {
			const dias = aplanarDias(await obtenerCalendario(sesion.accessToken));
			console.log('Daily Push: contribuciones de los últimos 7 días');
			console.table(dias.slice(-7));
		} catch (error) {
			console.error('Daily Push:', error instanceof Error ? error.message : error);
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

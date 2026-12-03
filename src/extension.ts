import * as vscode from 'vscode';
import { actualizarBarra, crearBarraEstado } from './barraEstado';
import { leerConfiguracion } from './configuracion';

// La extensión se activa sola cuando VS Code termina de arrancar (onStartupFinished)
export function activate(context: vscode.ExtensionContext) {
	console.log('Daily Push activo con la configuración:', leerConfiguracion());

	const barra = crearBarraEstado();

	// El id del comando debe coincidir con el declarado en package.json
	const revisarAhora = vscode.commands.registerCommand('dailyPush.revisarAhora', () => {
		vscode.window.showInformationMessage('Revisando...');
		// Números inventados: se reemplazan por los reales de GitHub en el Día 10
		actualizarBarra(barra, 12, 0);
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
	context.subscriptions.push(barra, revisarAhora, alCambiarConfiguracion);
}

export function deactivate() {}

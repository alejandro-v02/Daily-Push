import * as vscode from 'vscode';

/** Crea y muestra el indicador de racha en la barra de estado. */
export function crearBarraEstado(): vscode.StatusBarItem {
	const barra = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left);
	// Los $(...) son íconos integrados de VS Code
	barra.text = '$(flame) Racha: ?';
	barra.tooltip = 'Daily Push: haz clic para revisar tu racha ahora';
	// Al hacer clic se ejecuta el comando declarado en package.json
	barra.command = 'dailyPush.revisarAhora';
	barra.show();
	return barra;
}

/** Muestra la racha actual y las contribuciones de hoy en la barra de estado. */
export function actualizarBarra(barra: vscode.StatusBarItem, racha: number, hoy: number): void {
	barra.text = `$(flame) ${racha} días`;
	barra.tooltip = `Racha: ${racha} días\nContribuciones de hoy: ${hoy}\nHaz clic para revisar ahora`;
}

import * as vscode from 'vscode';

/** Devuelve "1 día" o "12 días" según la cantidad. */
export function diasEnTexto(cantidad: number): string {
	return `${cantidad} ${cantidad === 1 ? 'día' : 'días'}`;
}

/** Devuelve "1 contribución" o "3 contribuciones" según la cantidad. */
export function contribucionesEnTexto(cantidad: number): string {
	return `${cantidad} ${cantidad === 1 ? 'contribución' : 'contribuciones'}`;
}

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
	barra.text = `$(flame) ${diasEnTexto(racha)}`;
	barra.tooltip = [
		`Racha: ${diasEnTexto(racha)}`,
		`Hoy: ${contribucionesEnTexto(hoy)}`,
		'Haz clic para revisar ahora',
	].join('\n');
}

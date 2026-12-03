import * as vscode from 'vscode';

/** Crea y muestra el indicador de racha en la barra de estado. */
export function crearBarraEstado(): vscode.StatusBarItem {
	const barra = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left);
	// Los $(...) son íconos integrados de VS Code
	barra.text = '$(flame) Racha: ?';
	barra.show();
	return barra;
}

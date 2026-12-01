import * as vscode from 'vscode';

// La extensión se activa sola cuando VS Code termina de arrancar (onStartupFinished)
export function activate(context: vscode.ExtensionContext) {
	// El id del comando debe coincidir con el declarado en package.json
	const revisarAhora = vscode.commands.registerCommand('dailyPush.revisarAhora', () => {
		vscode.window.showInformationMessage('Revisando...');
	});

	// Lo guardado en subscriptions se libera cuando la extensión se desactiva
	context.subscriptions.push(revisarAhora);
}

export function deactivate() {}

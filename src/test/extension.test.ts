import * as assert from 'assert';
import * as vscode from 'vscode';

suite('Daily Push', () => {
	test('registra el comando revisarAhora', async () => {
		// Ejecutar el comando activa la extensión; falla si nadie lo registró
		await vscode.commands.executeCommand('dailyPush.revisarAhora');

		const comandos = await vscode.commands.getCommands(true);
		assert.ok(comandos.includes('dailyPush.revisarAhora'));
	});
});

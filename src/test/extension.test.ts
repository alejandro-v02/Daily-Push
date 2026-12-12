import * as assert from 'assert';
import * as vscode from 'vscode';

suite('Daily Push', () => {
	test('registra el comando revisarAhora', async () => {
		// Ejecutar el comando activa la extensión; falla si nadie lo registró
		await vscode.commands.executeCommand('dailyPush.revisarAhora');

		const comandos = await vscode.commands.getCommands(true);
		assert.ok(comandos.includes('dailyPush.revisarAhora'));
	});

	test('registra el comando conectar sin ejecutarlo (abriría el login real)', async () => {
		// Ejecutar revisarAhora garantiza que la extensión ya está activa
		await vscode.commands.executeCommand('dailyPush.revisarAhora');

		const comandos = await vscode.commands.getCommands(true);
		assert.ok(comandos.includes('dailyPush.conectar'));
	});

	test('registra el comando ideas sin ejecutarlo (abriría un selector)', async () => {
		await vscode.commands.executeCommand('dailyPush.revisarAhora');

		const comandos = await vscode.commands.getCommands(true);
		assert.ok(comandos.includes('dailyPush.ideas'));
	});
});

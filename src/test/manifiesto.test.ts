import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

// Las pruebas corren desde out/test, dos niveles por debajo de la raíz del proyecto
const RAIZ = path.join(__dirname, '..', '..');
const manifiesto = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));

suite('Manifiesto del paquete', () => {
	test('cada comando declarado queda registrado al activar la extensión', async () => {
		await vscode.commands.executeCommand('dailyPush.revisarAhora');
		const registrados = await vscode.commands.getCommands(true);

		for (const { command } of manifiesto.contributes.commands) {
			assert.ok(registrados.includes(command), `falta registrar ${command}`);
		}
	});

	test('el ícono existe y es un PNG de 128x128', () => {
		const png = fs.readFileSync(path.join(RAIZ, manifiesto.icon));

		assert.strictEqual(png.toString('ascii', 1, 4), 'PNG');
		assert.strictEqual(png.readUInt32BE(16), 128);
		assert.strictEqual(png.readUInt32BE(20), 128);
	});

	test('declara una licencia y el archivo LICENSE existe', () => {
		assert.strictEqual(manifiesto.license, 'MIT');
		assert.ok(fs.readFileSync(path.join(RAIZ, 'LICENSE'), 'utf8').startsWith('MIT License'));
	});

	test('tiene los datos que pide el Marketplace', () => {
		for (const campo of ['publisher', 'displayName', 'description', 'version']) {
			assert.ok(manifiesto[campo], `falta ${campo}`);
		}
		assert.ok(manifiesto.repository.url.endsWith('.git'));
	});
});

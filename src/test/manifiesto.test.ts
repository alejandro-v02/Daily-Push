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

	test('el ícono existe y es un PNG cuadrado de al menos 128x128', () => {
		const png = fs.readFileSync(path.join(RAIZ, manifiesto.icon));

		assert.strictEqual(png.toString('ascii', 1, 4), 'PNG');
		const ancho = png.readUInt32BE(16);
		assert.strictEqual(png.readUInt32BE(20), ancho, 'el ícono debe ser cuadrado');
		assert.ok(ancho >= 128, `el Marketplace pide al menos 128 px y tiene ${ancho}`);
		assert.ok(png.length < 500_000, 'el ícono pesa demasiado para ir dentro del paquete');
	});

	test('la meta diaria se declara entera, de 1 a 10 y con 1 por defecto', () => {
		const meta = manifiesto.contributes.configuration.properties['dailyPush.metaDiaria'];

		assert.strictEqual(meta.type, 'integer');
		assert.strictEqual(meta.minimum, 1);
		assert.strictEqual(meta.maximum, 10);
		assert.strictEqual(meta.default, 1);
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

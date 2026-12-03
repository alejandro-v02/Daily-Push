import * as assert from 'assert';
import * as vscode from 'vscode';
import {
	actualizarBarra,
	contribucionesEnTexto,
	crearBarraEstado,
	diasEnTexto,
} from '../barraEstado';

suite('Barra de estado', () => {
	let barra: vscode.StatusBarItem;

	setup(() => {
		barra = crearBarraEstado();
	});

	teardown(() => {
		barra.dispose();
	});

	test('arranca con la racha desconocida y un clic que ejecuta revisarAhora', () => {
		assert.strictEqual(barra.text, '$(flame) Racha: ?');
		assert.ok(barra.tooltip);
		assert.strictEqual(barra.command, 'dailyPush.revisarAhora');
	});

	test('muestra la racha y las contribuciones de hoy', () => {
		actualizarBarra(barra, 12, 3);

		assert.strictEqual(barra.text, '$(flame) 12 días');
		assert.strictEqual(
			barra.tooltip,
			'Racha: 12 días\nHoy: 3 contribuciones\nHaz clic para revisar ahora'
		);
	});

	test('usa el singular cuando la cantidad es 1', () => {
		actualizarBarra(barra, 1, 1);

		assert.strictEqual(barra.text, '$(flame) 1 día');
		assert.ok(String(barra.tooltip).includes('Hoy: 1 contribución\n'));
	});

	test('usa el plural cuando la cantidad es 0', () => {
		actualizarBarra(barra, 0, 0);

		assert.strictEqual(barra.text, '$(flame) 0 días');
		assert.ok(String(barra.tooltip).includes('Hoy: 0 contribuciones'));
	});

	test('los textos de cantidad respetan singular y plural', () => {
		assert.strictEqual(diasEnTexto(1), '1 día');
		assert.strictEqual(diasEnTexto(2), '2 días');
		assert.strictEqual(contribucionesEnTexto(1), '1 contribución');
		assert.strictEqual(contribucionesEnTexto(5), '5 contribuciones');
	});
});

import * as assert from 'assert';
import * as vscode from 'vscode';
import {
	actualizarBarra,
	contribucionesEnTexto,
	crearBarraEstado,
	diasEnTexto,
	mostrarConectar,
	mostrarSinConexion,
	mostrarSinDatos,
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

	test('el tooltip agrega lo pendiente en Git solo si hay algo', () => {
		actualizarBarra(barra, 3, 0, { sinPush: 2, sinCommit: 1, ramasSinPublicar: [] });
		assert.ok(String(barra.tooltip).includes('Git: 2 commits sin push, 1 cambio sin commitear\n'));

		actualizarBarra(barra, 3, 0, { sinPush: 0, sinCommit: 0, ramasSinPublicar: [] });
		assert.ok(!String(barra.tooltip).includes('Git:'));
	});

	test('en riesgo usa el fondo de advertencia y el tooltip lo explica', () => {
		actualizarBarra(barra, 7, 0, undefined, { enRiesgo: true });

		assert.ok(barra.backgroundColor instanceof vscode.ThemeColor);
		assert.strictEqual(barra.backgroundColor.id, 'statusBarItem.warningBackground');
		assert.ok(String(barra.tooltip).startsWith('Hoy no has contribuido: tu racha de 7 días está en juego\n'));
	});

	test('fuera de riesgo quita el fondo de advertencia que hubiera', () => {
		actualizarBarra(barra, 7, 0, undefined, { enRiesgo: true });
		actualizarBarra(barra, 8, 1);

		assert.strictEqual(barra.backgroundColor, undefined);
		assert.ok(!String(barra.tooltip).includes('en juego'));
	});

	test('los demás estados también quitan el fondo de advertencia', () => {
		for (const mostrar of [mostrarConectar, mostrarSinDatos, (b: vscode.StatusBarItem) => mostrarSinConexion(b, 'x')]) {
			actualizarBarra(barra, 7, 0, undefined, { enRiesgo: true });
			mostrar(barra);

			assert.strictEqual(barra.backgroundColor, undefined);
		}
	});

	test('el tooltip dice a qué hora se actualizó', () => {
		actualizarBarra(barra, 3, 1, undefined, { actualizadoA: new Date(2026, 11, 12, 9, 5) });

		assert.strictEqual(
			barra.tooltip,
			'Racha: 3 días\nHoy: 1 contribución\nActualizado a las 09:05\nHaz clic para revisar ahora'
		);
	});

	test('con meta 1 la barra no cambia', () => {
		actualizarBarra(barra, 4, 1, undefined, { meta: 1 });

		assert.strictEqual(barra.text, '$(flame) 4 días');
		assert.ok(!String(barra.tooltip).includes('Meta'));
	});

	test('con una meta mayor muestra el avance y el nivel', () => {
		actualizarBarra(barra, 4, 2, undefined, { meta: 5 });

		assert.strictEqual(barra.text, '$(flame) 4 días · 2/5');
		assert.ok(String(barra.tooltip).includes('Meta de hoy: 2/5 (intensivo)'));

		actualizarBarra(barra, 4, 2, undefined, { meta: 3 });
		assert.ok(String(barra.tooltip).includes('Meta de hoy: 2/3 (constante)'));
	});

	test('al cumplir la meta marca el visto y el tooltip lo dice', () => {
		actualizarBarra(barra, 4, 5, undefined, { meta: 5 });

		assert.strictEqual(barra.text, '$(flame) 4 días · 5/5 $(check)');
		assert.ok(String(barra.tooltip).includes('Meta de hoy cumplida: 5 (intensivo)'));
	});

	test('si haces más que la meta, el avance no se pasa de la meta', () => {
		actualizarBarra(barra, 4, 9, undefined, { meta: 5 });

		assert.strictEqual(barra.text, '$(flame) 4 días · 5/5 $(check)');
		assert.ok(String(barra.tooltip).includes('Hoy: 9 contribuciones'));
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

	test('sin sesión invita a conectar y el clic abre el login', () => {
		mostrarConectar(barra);

		assert.strictEqual(barra.text, '$(github) Conectar racha');
		assert.strictEqual(barra.command, 'dailyPush.conectar');
	});

	test('al volver a tener sesión recupera el estado sin datos y el clic revisa', () => {
		mostrarConectar(barra);
		mostrarSinDatos(barra);

		assert.strictEqual(barra.text, '$(flame) Racha: ?');
		assert.strictEqual(barra.command, 'dailyPush.revisarAhora');
	});

	test('los textos de cantidad respetan singular y plural', () => {
		assert.strictEqual(diasEnTexto(1), '1 día');
		assert.strictEqual(diasEnTexto(2), '2 días');
		assert.strictEqual(contribucionesEnTexto(1), '1 contribución');
		assert.strictEqual(contribucionesEnTexto(5), '5 contribuciones');
	});
});

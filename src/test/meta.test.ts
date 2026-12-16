import * as assert from 'assert';
import {
	META_MAXIMA,
	META_MINIMA,
	META_POR_DEFECTO,
	metaCumplida,
	nivelDeMeta,
	normalizarMeta,
	progresoEnTexto,
} from '../meta';

suite('Meta diaria', () => {
	test('los límites son de 1 a 10 y por defecto 1', () => {
		assert.strictEqual(META_MINIMA, 1);
		assert.strictEqual(META_MAXIMA, 10);
		assert.strictEqual(META_POR_DEFECTO, 1);
	});

	test('de 1 a 4 es constante y de 5 a 10 es intensivo', () => {
		for (const meta of [1, 2, 3, 4]) {
			assert.strictEqual(nivelDeMeta(meta), 'constante', `meta ${meta}`);
		}
		for (const meta of [5, 6, 7, 8, 9, 10]) {
			assert.strictEqual(nivelDeMeta(meta), 'intensivo', `meta ${meta}`);
		}
	});

	test('normalizarMeta respeta los valores válidos', () => {
		assert.strictEqual(normalizarMeta(1), 1);
		assert.strictEqual(normalizarMeta(7), 7);
		assert.strictEqual(normalizarMeta(10), 10);
	});

	test('normalizarMeta pone el tope en 10 y redondea hacia abajo', () => {
		assert.strictEqual(normalizarMeta(11), 10);
		assert.strictEqual(normalizarMeta(35), 10);
		assert.strictEqual(normalizarMeta(1000), 10);
		assert.strictEqual(normalizarMeta(4.9), 4);
	});

	test('normalizarMeta usa el valor por defecto si no es válida', () => {
		for (const invalido of [0, -3, 0.5, NaN, Infinity, '5', null, undefined, {}]) {
			assert.strictEqual(normalizarMeta(invalido), META_POR_DEFECTO, `con ${String(invalido)}`);
		}
	});

	test('progresoEnTexto nunca pasa de la meta', () => {
		assert.strictEqual(progresoEnTexto(0, 5), '0/5');
		assert.strictEqual(progresoEnTexto(3, 5), '3/5');
		assert.strictEqual(progresoEnTexto(8, 5), '5/5');
	});

	test('la meta se cumple al llegar a ella o pasarla', () => {
		assert.strictEqual(metaCumplida(4, 5), false);
		assert.strictEqual(metaCumplida(5, 5), true);
		assert.strictEqual(metaCumplida(9, 5), true);
	});
});

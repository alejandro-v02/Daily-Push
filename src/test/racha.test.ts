import * as assert from 'assert';
import type { Dia } from '../github';
import { calcularRacha, contribucionesHoy, mapaDeDias, rachaEnRiesgo } from '../racha';

// "Hoy" fijo para que las pruebas no dependan del día en que se ejecuten
const HOY = new Date(2026, 11, 6, 21, 0);

function mapa(...dias: [string, number][]) {
	return mapaDeDias(dias.map(([fecha, cantidad]): Dia => ({ fecha, cantidad })));
}

suite('Cálculo de la racha', () => {
	test('mapaDeDias asocia cada fecha con su cantidad', () => {
		const resultado = mapa(['2026-12-05', 5], ['2026-12-06', 0]);

		assert.strictEqual(resultado.size, 2);
		assert.strictEqual(resultado.get('2026-12-05'), 5);
		assert.strictEqual(resultado.get('2026-12-06'), 0);
	});

	test('contribucionesHoy devuelve la cantidad de la fecha de hoy, o 0 si no aparece', () => {
		assert.strictEqual(contribucionesHoy(mapa(['2026-12-06', 3]), HOY), 3);
		assert.strictEqual(contribucionesHoy(mapa(['2026-12-05', 3]), HOY), 0);
	});

	test('racha 0: ni hoy ni ayer hay contribuciones', () => {
		assert.strictEqual(calcularRacha(mapa(['2026-12-04', 8], ['2026-12-05', 0], ['2026-12-06', 0]), HOY), 0);
		assert.strictEqual(calcularRacha(mapa(), HOY), 0);
	});

	test('racha 1: solo hoy', () => {
		assert.strictEqual(calcularRacha(mapa(['2026-12-05', 0], ['2026-12-06', 2]), HOY), 1);
	});

	test('hoy en 0 con ayer en 5: la racha sigue viva y cuenta desde ayer', () => {
		assert.strictEqual(calcularRacha(mapa(['2026-12-05', 5], ['2026-12-06', 0]), HOY), 1);
	});

	test('si el calendario aún no trae hoy, cuenta desde ayer', () => {
		assert.strictEqual(calcularRacha(mapa(['2026-12-04', 1], ['2026-12-05', 1]), HOY), 2);
	});

	test('un día en 0 corta la racha', () => {
		const dias = mapa(
			['2026-12-02', 4],
			['2026-12-03', 0],
			['2026-12-04', 1],
			['2026-12-05', 2],
			['2026-12-06', 1]
		);

		assert.strictEqual(calcularRacha(dias, HOY), 3);
	});

	test('cruza el cambio de mes', () => {
		const dias = mapa(['2026-11-29', 1], ['2026-11-30', 1], ['2026-12-01', 1]);

		assert.strictEqual(calcularRacha(dias, new Date(2026, 11, 1, 0, 5)), 3);
	});

	test('cruza el cambio de año', () => {
		const dias = mapa(['2026-12-30', 1], ['2026-12-31', 1], ['2027-01-01', 1]);

		assert.strictEqual(calcularRacha(dias, new Date(2027, 0, 1, 23, 59)), 3);
	});
});

suite('rachaEnRiesgo', () => {
	const a = (horas: number, minutos = 0) => new Date(2026, 11, 12, horas, minutos);

	test('hay riesgo con racha, hoy en 0 y pasada la hora del recordatorio', () => {
		assert.strictEqual(rachaEnRiesgo(5, 0, '20:00', a(20, 0)), true);
		assert.strictEqual(rachaEnRiesgo(5, 0, '20:00', a(23, 59)), true);
	});

	test('antes de la hora del recordatorio todavía no hay riesgo', () => {
		assert.strictEqual(rachaEnRiesgo(5, 0, '20:00', a(19, 59)), false);
	});

	test('si hoy ya contribuiste no hay riesgo', () => {
		assert.strictEqual(rachaEnRiesgo(5, 1, '20:00', a(22, 0)), false);
	});

	test('sin racha acumulada no hay nada que perder', () => {
		assert.strictEqual(rachaEnRiesgo(0, 0, '20:00', a(22, 0)), false);
	});

	test('con una hora inválida nunca marca riesgo', () => {
		assert.strictEqual(rachaEnRiesgo(5, 0, 'nunca', a(22, 0)), false);
	});
});

suite('Racha en los bordes del calendario', () => {
	const mapaCon = (...fechas: string[]) => mapaDeDias(fechas.map((fecha) => ({ fecha, cantidad: 1 })));

	test('sigue contando al cambiar de año', () => {
		const mapa = mapaCon('2026-12-30', '2026-12-31', '2027-01-01');

		assert.strictEqual(calcularRacha(mapa, new Date(2027, 0, 1, 10)), 3);
	});

	test('cuenta el 29 de febrero de un año bisiesto', () => {
		const mapa = mapaCon('2028-02-28', '2028-02-29', '2028-03-01');

		assert.strictEqual(calcularRacha(mapa, new Date(2028, 2, 1, 0, 0)), 3);
	});

	test('a las 00:00 la racha de ayer sigue viva', () => {
		const mapa = mapaCon('2026-12-12', '2026-12-13');

		assert.strictEqual(calcularRacha(mapa, new Date(2026, 11, 14, 0, 0)), 2);
	});

	test('un día completo sin contribuir la rompe', () => {
		const mapa = mapaCon('2026-12-11', '2026-12-12');

		assert.strictEqual(calcularRacha(mapa, new Date(2026, 11, 14, 12)), 0);
	});
});

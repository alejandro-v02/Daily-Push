import * as assert from 'assert';
import { fechaLocal, horaCorta, parsearHora, yaPaso } from '../tiempo';

suite('Funciones de tiempo', () => {
	suite('fechaLocal', () => {
		test('devuelve año-mes-día', () => {
			assert.strictEqual(fechaLocal(new Date(2026, 10, 30, 12, 0)), '2026-11-30');
		});

		test('completa con ceros el mes y el día', () => {
			assert.strictEqual(fechaLocal(new Date(2026, 0, 5, 9, 30)), '2026-01-05');
		});

		test('un minuto antes de la medianoche sigue siendo el mismo día local', () => {
			// Con toISOString() esto podría saltar al día siguiente según la zona horaria
			assert.strictEqual(fechaLocal(new Date(2026, 11, 31, 23, 59, 59)), '2026-12-31');
		});

		test('justo después de la medianoche ya es el día siguiente', () => {
			assert.strictEqual(fechaLocal(new Date(2027, 0, 1, 0, 0, 1)), '2027-01-01');
		});

		test('sin argumentos usa el día de hoy', () => {
			assert.strictEqual(fechaLocal(), fechaLocal(new Date()));
		});
	});

	suite('parsearHora', () => {
		test('separa horas y minutos', () => {
			assert.deepStrictEqual(parsearHora('20:00'), { horas: 20, minutos: 0 });
			assert.deepStrictEqual(parsearHora('08:05'), { horas: 8, minutos: 5 });
			assert.deepStrictEqual(parsearHora('00:00'), { horas: 0, minutos: 0 });
			assert.deepStrictEqual(parsearHora('23:59'), { horas: 23, minutos: 59 });
		});

		test('rechaza formatos inválidos', () => {
			for (const invalida of ['24:00', '20:60', '8:00', '20:5', 'noche', '', '20:00:00', ' 20:00']) {
				assert.strictEqual(parsearHora(invalida), undefined, `"${invalida}" debería ser inválida`);
			}
		});
	});

	suite('yaPaso', () => {
		const a = (horas: number, minutos: number) => new Date(2026, 10, 30, horas, minutos);

		test('es falso antes de la hora', () => {
			assert.strictEqual(yaPaso('20:00', a(19, 59)), false);
			assert.strictEqual(yaPaso('21:30', a(21, 29)), false);
		});

		test('es verdadero justo a la hora y después', () => {
			assert.strictEqual(yaPaso('20:00', a(20, 0)), true);
			assert.strictEqual(yaPaso('20:00', a(20, 1)), true);
			assert.strictEqual(yaPaso('20:00', a(23, 59)), true);
		});

		test('a la medianoche todavía no pasó ninguna hora de la noche', () => {
			assert.strictEqual(yaPaso('20:00', a(0, 0)), false);
			assert.strictEqual(yaPaso('00:00', a(0, 0)), true);
		});

		test('una hora inválida nunca se considera pasada', () => {
			assert.strictEqual(yaPaso('noche', a(23, 59)), false);
			assert.strictEqual(yaPaso('25:00', a(23, 59)), false);
		});
	});
});

suite('horaCorta', () => {
	test('usa dos dígitos en horas y minutos', () => {
		assert.strictEqual(horaCorta(new Date(2026, 11, 12, 9, 5)), '09:05');
		assert.strictEqual(horaCorta(new Date(2026, 11, 12, 0, 0)), '00:00');
	});

	test('usa la hora local de 24 horas', () => {
		assert.strictEqual(horaCorta(new Date(2026, 11, 12, 21, 30)), '21:30');
		assert.strictEqual(horaCorta(new Date(2026, 11, 12, 23, 59)), '23:59');
	});
});

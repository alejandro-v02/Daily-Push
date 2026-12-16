import * as assert from 'assert';
import * as vscode from 'vscode';
import { leerConfiguracion, POR_DEFECTO } from '../configuracion';

const OPCIONES = ['horaRecordatorio', 'horaUltimoAviso', 'intervaloMinutos', 'metaDiaria', 'horaRescate'];

async function escribir(opcion: string, valor: unknown) {
	await vscode.workspace
		.getConfiguration('dailyPush')
		.update(opcion, valor, vscode.ConfigurationTarget.Global);
}

suite('Configuración de Daily Push', function () {
	// Escribir ajustes en disco puede tardar más que los 2 s por defecto de mocha
	this.timeout(15000);

	teardown(async () => {
		// Solo restaura lo que alguna prueba cambió: escribir sin necesidad a veces se queda colgado
		for (const opcion of OPCIONES) {
			const actual = vscode.workspace.getConfiguration('dailyPush').inspect(opcion);
			if (actual?.globalValue !== undefined) {
				await escribir(opcion, undefined);
			}
		}
	});

	test('sin cambios del usuario devuelve los valores por defecto', () => {
		assert.deepStrictEqual(leerConfiguracion(), POR_DEFECTO);
		assert.deepStrictEqual(POR_DEFECTO, {
			horaRecordatorio: '20:00',
			horaUltimoAviso: '21:30',
			intervaloMinutos: 10,
			metaDiaria: 1,
			horaRescate: '21:00',
		});
	});

	test('lee los valores que el usuario cambia', async () => {
		await escribir('horaRecordatorio', '19:15');
		await escribir('horaUltimoAviso', '22:00');
		await escribir('intervaloMinutos', 5);

		assert.deepStrictEqual(leerConfiguracion(), {
			horaRecordatorio: '19:15',
			horaUltimoAviso: '22:00',
			intervaloMinutos: 5,
			metaDiaria: 1,
			horaRescate: '21:00',
		});
	});

	test('usa el valor por defecto si la hora está mal escrita', async () => {
		await escribir('horaRecordatorio', '25:99');
		await escribir('horaUltimoAviso', 'noche');

		const config = leerConfiguracion();
		assert.strictEqual(config.horaRecordatorio, POR_DEFECTO.horaRecordatorio);
		assert.strictEqual(config.horaUltimoAviso, POR_DEFECTO.horaUltimoAviso);
	});

	test('si las horas están al revés, el primer aviso es el más temprano', async () => {
		await escribir('horaRecordatorio', '22:30');
		await escribir('horaUltimoAviso', '21:00');

		const config = leerConfiguracion();
		assert.strictEqual(config.horaRecordatorio, '21:00');
		assert.strictEqual(config.horaUltimoAviso, '22:30');
	});

	test('lee la meta diaria y la limita a 10', async () => {
		await escribir('metaDiaria', 6);
		assert.strictEqual(leerConfiguracion().metaDiaria, 6);

		await escribir('metaDiaria', 35);
		assert.strictEqual(leerConfiguracion().metaDiaria, 10);
	});

	test('usa la meta por defecto si no es válida', async () => {
		for (const invalido of [0, -2, 'mucho']) {
			await escribir('metaDiaria', invalido);
			assert.strictEqual(leerConfiguracion().metaDiaria, 1);
		}
	});

	test('usa el valor por defecto si el intervalo no es válido', async () => {
		for (const invalido of [0, -5, 'diez']) {
			await escribir('intervaloMinutos', invalido);
			assert.strictEqual(leerConfiguracion().intervaloMinutos, POR_DEFECTO.intervaloMinutos);
		}
	});
});

import * as assert from 'assert';
import * as vscode from 'vscode';
import { SIN_PENDIENTES } from '../git';
import type { SemanaDeApi } from '../github';
import { Dependencias, revisar } from '../revision';
import { fechaLocal } from '../tiempo';

const SESION = { accessToken: 'token-de-prueba' };

/** Calendario con `cantidad` contribuciones hoy. */
function calendario(cantidad: number): SemanaDeApi[] {
	return [{ contributionDays: [{ date: fechaLocal(), contributionCount: cantidad }] }];
}

suite('Revisión de la racha', () => {
	let barra: vscode.StatusBarItem;

	setup(() => {
		// Una barra que no se muestra: evita mezclarse con la de la extensión activa
		barra = vscode.window.createStatusBarItem();
	});

	teardown(() => {
		barra.dispose();
	});

	test('con sesión actualiza la barra y devuelve la racha', async () => {
		const resultado = await revisar(barra, {
			recuperarSesion: async () => SESION,
			obtenerCalendario: async () => calendario(2),
			leerEstadoGit: async () => SIN_PENDIENTES,
		});

		assert.deepStrictEqual(resultado, {
			tipo: 'ok',
			racha: 1,
			hoy: 2,
			git: SIN_PENDIENTES,
			vigente: true,
		});
		assert.strictEqual(barra.text, '$(flame) 1 día');
	});

	test('sin sesión muestra Conectar y no consulta GitHub', async () => {
		let consultas = 0;

		const resultado = await revisar(barra, {
			recuperarSesion: async () => undefined,
			obtenerCalendario: async () => {
				consultas++;
				return calendario(1);
			},
		});

		assert.deepStrictEqual(resultado, { tipo: 'sin-sesion' });
		assert.strictEqual(barra.text, '$(github) Conectar racha');
		assert.strictEqual(consultas, 0);
	});

	test('si la consulta falla no lanza error y la barra avisa sin conexión', async () => {
		const resultado = await revisar(barra, {
			recuperarSesion: async () => SESION,
			obtenerCalendario: async () => {
				throw new Error('No hay internet');
			},
		});

		assert.deepStrictEqual(resultado, { tipo: 'error', mensaje: 'No hay internet' });
		assert.strictEqual(barra.text, '$(cloud-offline) Racha');
		assert.ok(String(barra.tooltip).includes('No hay internet'));
		assert.strictEqual(barra.command, 'dailyPush.revisarAhora');
	});

	test('al recuperar la conexión la barra vuelve a mostrar la racha', async () => {
		await revisar(barra, {
			recuperarSesion: async () => SESION,
			obtenerCalendario: async () => {
				throw new Error('No hay internet');
			},
		});

		await revisar(barra, {
			recuperarSesion: async () => SESION,
			obtenerCalendario: async () => calendario(1),
		});

		assert.strictEqual(barra.text, '$(flame) 1 día');
	});

	test('una respuesta tardía no pisa a una revisión más reciente', async () => {
		let responder: (semanas: SemanaDeApi[]) => void = () => {};
		const lenta: Partial<Dependencias> = {
			recuperarSesion: async () => SESION,
			obtenerCalendario: () => new Promise((resolver) => (responder = resolver)),
		};

		// La primera revisión queda esperando a GitHub...
		const primera = revisar(barra, lenta);
		await new Promise((listo) => setTimeout(listo, 10));
		// ...mientras tanto el usuario cierra sesión y se vuelve a revisar
		await revisar(barra, {
			recuperarSesion: async () => undefined,
			obtenerCalendario: async () => calendario(1),
		});
		responder(calendario(5));
		const resultadoAntiguo = await primera;

		assert.strictEqual(barra.text, '$(github) Conectar racha');
		// Quien reciba este resultado sabe que ya está desactualizado (no debe disparar avisos)
		assert.ok(resultadoAntiguo.tipo === 'ok' && resultadoAntiguo.vigente === false);
	});
});

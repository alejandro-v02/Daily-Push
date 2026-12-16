import * as assert from 'assert';
import * as vscode from 'vscode';
import { SIN_PENDIENTES } from '../git';
import { ErrorGitHub, SemanaDeApi } from '../github';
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

	suite('riesgo de perder la racha', () => {
		const dia = (atras: number, cantidad: number) => {
			const fecha = new Date();
			fecha.setDate(fecha.getDate() - atras);
			return { date: fechaLocal(fecha), contributionCount: cantidad };
		};
		// Ayer hubo una contribución y hoy ninguna: racha de 1 día con hoy en 0
		const ayerSiHoyNo: SemanaDeApi[] = [{ contributionDays: [dia(1, 1), dia(0, 0)] }];
		const a = (horas: number, minutos = 0) => new Date(2026, 11, 12, horas, minutos);

		const revisarA = (ahora: Date, semanas: SemanaDeApi[]) =>
			revisar(barra, {
				recuperarSesion: async () => SESION,
				obtenerCalendario: async () => semanas,
				leerEstadoGit: async () => SIN_PENDIENTES,
				ahora: () => ahora,
				horaRecordatorio: () => '20:00',
			});

		test('pasada la hora del recordatorio y con hoy en 0, la barra se pone en advertencia', async () => {
			await revisarA(a(20, 30), ayerSiHoyNo);

			assert.ok(barra.backgroundColor instanceof vscode.ThemeColor);
			assert.ok(String(barra.tooltip).includes('está en juego'));
			assert.ok(String(barra.tooltip).includes('Actualizado a las 20:30'));
		});

		test('antes de la hora del recordatorio la barra sigue normal', async () => {
			await revisarA(a(18, 0), ayerSiHoyNo);

			assert.strictEqual(barra.backgroundColor, undefined);
		});

		test('si hoy ya contribuiste la advertencia se quita', async () => {
			await revisarA(a(21, 0), ayerSiHoyNo);
			await revisarA(a(21, 5), [{ contributionDays: [dia(1, 1), dia(0, 2)] }]);

			assert.strictEqual(barra.backgroundColor, undefined);
		});
	});

	test('con la sesión vencida ofrece reconectar, y al volver a haber datos el clic revisa', async () => {
		await revisar(barra, {
			recuperarSesion: async () => SESION,
			obtenerCalendario: async () => {
				throw new ErrorGitHub('La sesión de GitHub venció.', 401);
			},
		});

		assert.strictEqual(barra.text, '$(github) Reconectar racha');
		const comando = barra.command as vscode.Command;
		assert.strictEqual(comando.command, 'dailyPush.conectar');
		assert.deepStrictEqual(comando.arguments, [true]);

		await revisar(barra, {
			recuperarSesion: async () => SESION,
			obtenerCalendario: async () => calendario(1),
			leerEstadoGit: async () => SIN_PENDIENTES,
		});

		assert.strictEqual(barra.command, 'dailyPush.revisarAhora');
	});

	test('con una meta diaria mayor que 1 la barra muestra el avance', async () => {
		await revisar(barra, {
			recuperarSesion: async () => SESION,
			obtenerCalendario: async () => calendario(2),
			leerEstadoGit: async () => SIN_PENDIENTES,
			metaDiaria: () => 5,
		});

		assert.strictEqual(barra.text, '$(flame) 1 día · 2/5');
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

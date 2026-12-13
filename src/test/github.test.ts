import * as assert from 'assert';
import {
	aplanarDias,
	CONSULTA_CALENDARIO,
	ErrorGitHub,
	obtenerCalendario,
	PERMISOS_GITHUB,
	recuperarSesion,
	SemanaDeApi,
} from '../github';

const SEMANAS: SemanaDeApi[] = [
	{
		contributionDays: [
			{ date: '2026-11-29', contributionCount: 0 },
			{ date: '2026-11-30', contributionCount: 3 },
		],
	},
	{
		contributionDays: [{ date: '2026-11-22', contributionCount: 1 }],
	},
];

function respuestaCon(cuerpo: unknown, estado = 200): Response {
	return new Response(JSON.stringify(cuerpo), { status: estado });
}

suite('Conexión con GitHub', () => {
	test('solo pide el permiso mínimo read:user', () => {
		assert.deepStrictEqual(PERMISOS_GITHUB, ['read:user']);
	});

	test('sin sesión iniciada, recuperarSesion devuelve undefined y no abre ninguna ventana', async () => {
		// En la copia aislada de VS Code de las pruebas nadie ha iniciado sesión
		assert.strictEqual(await recuperarSesion(), undefined);
	});

	suite('aplanarDias', () => {
		test('junta las semanas en una lista ordenada de la fecha más antigua a la más reciente', () => {
			assert.deepStrictEqual(aplanarDias(SEMANAS), [
				{ fecha: '2026-11-22', cantidad: 1 },
				{ fecha: '2026-11-29', cantidad: 0 },
				{ fecha: '2026-11-30', cantidad: 3 },
			]);
		});

		test('sin semanas devuelve una lista vacía', () => {
			assert.deepStrictEqual(aplanarDias([]), []);
		});
	});

	suite('obtenerCalendario (con fetch simulado)', () => {
		const fetchOriginal = globalThis.fetch;

		teardown(() => {
			globalThis.fetch = fetchOriginal;
		});

		function simular(respuesta: () => Promise<Response>) {
			const llamadas: { url: string; init?: RequestInit }[] = [];
			globalThis.fetch = async (url, init) => {
				llamadas.push({ url: String(url), init });
				return respuesta();
			};
			return llamadas;
		}

		test('envía la consulta con el token en el encabezado Authorization', async () => {
			const llamadas = simular(async () =>
				respuestaCon({
					data: { viewer: { contributionsCollection: { contributionCalendar: { weeks: SEMANAS } } } },
				})
			);

			const semanas = await obtenerCalendario('token-de-prueba');

			assert.deepStrictEqual(semanas, SEMANAS);
			assert.strictEqual(llamadas.length, 1);
			assert.strictEqual(llamadas[0].url, 'https://api.github.com/graphql');
			assert.strictEqual(llamadas[0].init?.method, 'POST');
			const encabezados = llamadas[0].init?.headers as Record<string, string>;
			assert.strictEqual(encabezados['Authorization'], 'Bearer token-de-prueba');
			assert.deepStrictEqual(JSON.parse(String(llamadas[0].init?.body)), { query: CONSULTA_CALENDARIO });
		});

		test('la consulta pide fecha y cantidad de cada día', () => {
			assert.ok(CONSULTA_CALENDARIO.includes('contributionCalendar'));
			assert.ok(CONSULTA_CALENDARIO.includes('date'));
			assert.ok(CONSULTA_CALENDARIO.includes('contributionCount'));
		});

		test('un 401 se informa como sesión vencida', async () => {
			simular(async () => respuestaCon({ message: 'Bad credentials' }, 401));

			await assert.rejects(obtenerCalendario('vencido'), (error) => {
				assert.ok(error instanceof ErrorGitHub);
				assert.strictEqual(error.estado, 401);
				assert.ok(error.message.includes('venció'));
				return true;
			});
		});

		test('otro estado HTTP incluye el código en el mensaje', async () => {
			simular(async () => respuestaCon({}, 502));

			await assert.rejects(obtenerCalendario('x'), (error) => {
				assert.ok(error instanceof ErrorGitHub);
				assert.strictEqual(error.estado, 502);
				assert.ok(error.message.includes('502'));
				return true;
			});
		});

		test('el límite de consultas y las caídas se explican en palabras', async () => {
			const casos: [number, string][] = [
				[403, 'límite de uso'],
				[429, 'límite de uso'],
				[503, 'tiene problemas'],
			];
			for (const [estado, esperado] of casos) {
				simular(async () => respuestaCon({}, estado));

				await assert.rejects(obtenerCalendario('x'), (error) => {
					assert.ok(error instanceof ErrorGitHub);
					assert.strictEqual(error.estado, estado);
					assert.ok(error.message.includes(esperado), error.message);
					return true;
				});
			}
		});

		test('los errores de GraphQL con estado 200 también fallan', async () => {
			simular(async () => respuestaCon({ errors: [{ message: 'Algo salió mal' }] }));

			await assert.rejects(obtenerCalendario('x'), (error) => {
				assert.ok(error instanceof ErrorGitHub);
				assert.ok(error.message.includes('Algo salió mal'));
				return true;
			});
		});

		test('una respuesta sin datos falla', async () => {
			simular(async () => respuestaCon({}));

			await assert.rejects(obtenerCalendario('x'), (error) => error instanceof ErrorGitHub);
		});

		test('una respuesta que no es JSON falla', async () => {
			simular(async () => new Response('<html>no es json</html>', { status: 200 }));

			await assert.rejects(obtenerCalendario('x'), (error) => error instanceof ErrorGitHub);
		});

		test('sin internet falla con un mensaje claro', async () => {
			simular(async () => {
				throw new TypeError('fetch failed');
			});

			await assert.rejects(obtenerCalendario('x'), (error) => {
				assert.ok(error instanceof ErrorGitHub);
				assert.strictEqual(error.estado, undefined);
				assert.ok(error.message.includes('internet'));
				return true;
			});
		});
	});
});

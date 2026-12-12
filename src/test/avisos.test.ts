import * as assert from 'assert';
import { avisoPendiente, Avisos, botonPrincipal, claveAviso, Memoria, mensajeAviso } from '../avisos';
import { EstadoGit, SIN_PENDIENTES } from '../git';

const estadoGit = (parcial: Partial<EstadoGit>): EstadoGit => ({ ...SIN_PENDIENTES, ...parcial });

const HORAS = { horaRecordatorio: '20:00', horaUltimoAviso: '21:30' };
const a = (horas: number, minutos: number, dia = 11) => new Date(2026, 11, dia, horas, minutos);

// Deja que se resuelva la respuesta simulada del usuario
const esperarRespuesta = () => new Promise((listo) => setTimeout(listo, 10));

function memoria(): Memoria {
	const datos = new Map<string, unknown>();
	return {
		get: <T>(clave: string) => datos.get(clave) as T | undefined,
		update: async (clave, valor) => {
			datos.set(clave, valor);
		},
	};
}

/** Unos avisos con reloj ajustable que registran lo que muestran. */
function preparar(compartida = memoria()) {
	const estado = {
		ahora: a(19, 0),
		respuesta: undefined as string | undefined,
		mostrados: [] as { mensaje: string; botones: string[] }[],
		/** Comandos de VS Code que pidieron los botones (git.push...). */
		comandos: [] as string[],
		/** Si es verdadero, los comandos fallan como un push rechazado. */
		fallar: false,
		/** Veces que se pidió revisar de nuevo tras un push. */
		revisionesTrasPush: 0,
	};
	const avisos = new Avisos({
		reloj: () => estado.ahora,
		memoria: compartida,
		preguntar: (mensaje, ...botones) => {
			estado.mostrados.push({ mensaje, botones });
			return Promise.resolve(estado.respuesta);
		},
		ejecutar: (comando) => {
			estado.comandos.push(comando);
			return estado.fallar ? Promise.reject(new Error('rechazado')) : Promise.resolve();
		},
		despuesDePush: () => {
			estado.revisionesTrasPush++;
		},
	});
	const evaluarA = (fecha: Date, hoy = 0, racha = 4, git: EstadoGit = SIN_PENDIENTES) => {
		estado.ahora = fecha;
		avisos.evaluar({ racha, hoy }, HORAS, git);
		return estado.mostrados.length;
	};
	return { estado, evaluarA };
}

suite('Recordatorios', () => {
	test('avisoPendiente: nada antes de la hora ni si ya hay contribuciones', () => {
		assert.strictEqual(avisoPendiente({ ...HORAS, hoy: 0, ahora: a(19, 59) }, new Set()), undefined);
		assert.strictEqual(avisoPendiente({ ...HORAS, hoy: 1, ahora: a(22, 0) }, new Set()), undefined);
	});

	test('avisoPendiente: primero a su hora y último a la suya', () => {
		assert.strictEqual(avisoPendiente({ ...HORAS, hoy: 0, ahora: a(20, 0) }, new Set()), 'primero');
		assert.strictEqual(avisoPendiente({ ...HORAS, hoy: 0, ahora: a(21, 30) }, new Set()), 'ultimo');
	});

	test('claveAviso incluye la fecha local', () => {
		assert.strictEqual(claveAviso('primero', a(20, 0)), '2026-12-11:primero');
	});

	test('muestra cada aviso una sola vez aunque se revise muchas veces', () => {
		const { evaluarA } = preparar();

		assert.strictEqual(evaluarA(a(20, 0)), 1);
		assert.strictEqual(evaluarA(a(20, 10)), 1);
		assert.strictEqual(evaluarA(a(21, 30)), 2);
		assert.strictEqual(evaluarA(a(21, 40)), 2);
	});

	test('al abrir VS Code tarde solo sale el último aviso', () => {
		const { estado, evaluarA } = preparar();

		assert.strictEqual(evaluarA(a(22, 0)), 1);
		assert.ok(estado.mostrados[0].mensaje.includes('último aviso'));
	});

	test('al día siguiente los avisos vuelven a salir', () => {
		const { evaluarA } = preparar();

		evaluarA(a(20, 0, 11));

		assert.strictEqual(evaluarA(a(20, 0, 12)), 2);
	});

	test('ofrece los botones de ideas y de posponer', () => {
		const { estado, evaluarA } = preparar();

		evaluarA(a(20, 0));

		assert.deepStrictEqual(estado.mostrados[0].botones, ['Ideas para un commit', 'Posponer 30 min']);
	});

	test('el botón Ideas para un commit abre el selector de ideas', async () => {
		const { estado, evaluarA } = preparar();
		estado.respuesta = 'Ideas para un commit';

		evaluarA(a(20, 0));
		await esperarRespuesta();

		assert.deepStrictEqual(estado.comandos, ['dailyPush.ideas']);
		assert.strictEqual(estado.revisionesTrasPush, 0);
	});

	test('posponer silencia 30 minutos y luego vuelve a avisar', async () => {
		const { estado, evaluarA } = preparar();
		estado.respuesta = 'Posponer 30 min';

		evaluarA(a(20, 0));
		await esperarRespuesta();
		estado.respuesta = undefined;

		assert.strictEqual(evaluarA(a(20, 29)), 1);
		assert.strictEqual(evaluarA(a(20, 30)), 2);
	});

	test('un aviso ya mostrado no se repite tras reiniciar VS Code', () => {
		const compartida = memoria();
		preparar(compartida).evaluarA(a(20, 0));

		// "Reiniciar" es crear otro objeto con la misma memoria
		assert.strictEqual(preparar(compartida).evaluarA(a(20, 10)), 0);
	});

	suite('según el estado de Git', () => {
		test('con commits sin push lo dice y ofrece Hacer push', () => {
			const { estado, evaluarA } = preparar();

			evaluarA(a(20, 0), 0, 4, estadoGit({ sinPush: 2 }));

			assert.ok(estado.mostrados[0].mensaje.includes('Tienes 2 commits sin push.'));
			assert.deepStrictEqual(estado.mostrados[0].botones, ['Hacer push', 'Posponer 30 min']);
		});

		test('con cambios sin commitear lo dice y ofrece Ver cambios', () => {
			const { estado, evaluarA } = preparar();

			evaluarA(a(20, 0), 0, 4, estadoGit({ sinCommit: 3 }));

			assert.ok(estado.mostrados[0].mensaje.includes('Tienes 3 cambios sin commitear.'));
			assert.deepStrictEqual(estado.mostrados[0].botones, ['Ver cambios', 'Posponer 30 min']);
		});

		test('con una rama sin publicar la nombra y ofrece Publicar rama', () => {
			const { estado, evaluarA } = preparar();

			evaluarA(a(20, 0), 0, 4, estadoGit({ ramasSinPublicar: ['nueva'] }));

			assert.ok(estado.mostrados[0].mensaje.includes('Tienes la rama nueva sin publicar.'));
			assert.deepStrictEqual(estado.mostrados[0].botones, ['Publicar rama', 'Posponer 30 min']);
		});

		test('el último aviso también menciona lo pendiente', () => {
			const mensaje = mensajeAviso('ultimo', 5, estadoGit({ sinPush: 1, sinCommit: 2 }));

			assert.ok(mensaje.includes('pierdes tu racha de 5 días'));
			assert.ok(mensaje.includes('Tienes 1 commit sin push y 2 cambios sin commitear.'));
		});

		test('sin nada pendiente sigue ofreciendo ideas y la pregunta de siempre', () => {
			assert.strictEqual(botonPrincipal(SIN_PENDIENTES), 'Ideas para un commit');
			assert.ok(mensajeAviso('primero', 4).endsWith('¿Hacemos un commit real?'));
		});

		test('el push va primero, luego publicar la rama y al final los cambios', () => {
			const todo = estadoGit({ sinPush: 1, sinCommit: 1, ramasSinPublicar: ['x'] });

			assert.strictEqual(botonPrincipal(todo), 'Hacer push');
			assert.strictEqual(botonPrincipal({ ...todo, sinPush: 0 }), 'Publicar rama');
			assert.strictEqual(botonPrincipal({ ...todo, sinPush: 0, ramasSinPublicar: [] }), 'Ver cambios');
		});

		test('Hacer push ejecuta git.push y después pide revisar la racha', async () => {
			const { estado, evaluarA } = preparar();
			estado.respuesta = 'Hacer push';

			evaluarA(a(20, 0), 0, 4, estadoGit({ sinPush: 1 }));
			await esperarRespuesta();

			assert.deepStrictEqual(estado.comandos, ['git.push']);
			assert.strictEqual(estado.revisionesTrasPush, 1);
		});

		test('si el push falla no se vuelve a revisar', async () => {
			const { estado, evaluarA } = preparar();
			estado.respuesta = 'Hacer push';
			estado.fallar = true;

			evaluarA(a(20, 0), 0, 4, estadoGit({ sinPush: 1 }));
			await esperarRespuesta();

			assert.deepStrictEqual(estado.comandos, ['git.push']);
			assert.strictEqual(estado.revisionesTrasPush, 0);
		});

		test('Publicar rama ejecuta git.publish y Ver cambios abre el control de código fuente', async () => {
			const publicar = preparar();
			publicar.estado.respuesta = 'Publicar rama';
			publicar.evaluarA(a(20, 0), 0, 4, estadoGit({ ramasSinPublicar: ['x'] }));

			const cambios = preparar();
			cambios.estado.respuesta = 'Ver cambios';
			cambios.evaluarA(a(20, 0), 0, 4, estadoGit({ sinCommit: 1 }));
			await esperarRespuesta();

			assert.deepStrictEqual(publicar.estado.comandos, ['git.publish']);
			assert.strictEqual(publicar.estado.revisionesTrasPush, 1);
			assert.deepStrictEqual(cambios.estado.comandos, ['workbench.view.scm']);
			assert.strictEqual(cambios.estado.revisionesTrasPush, 0);
		});
	});

	test('el último aviso dice cuántos días de racha están en juego', () => {
		assert.ok(mensajeAviso('ultimo', 12).includes('12 días'));
		assert.ok(mensajeAviso('ultimo', 1).includes('1 día.'));
		assert.ok(!mensajeAviso('ultimo', 0).includes('racha'));
	});
});

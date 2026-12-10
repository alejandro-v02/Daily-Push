import * as assert from 'assert';
import {
	ApiGit,
	describirPendientes,
	esperarGitListo,
	EstadoGit,
	RamaGit,
	RepositorioGit,
	resumirEstado,
	SIN_PENDIENTES,
} from '../git';

const cambio = (uri: string) => ({ uri: { toString: () => uri } });

/** Un repositorio simulado: por defecto en la rama main, ya publicada, con un remoto y sin cambios. */
function repo(
	opciones: {
		HEAD?: RamaGit | null;
		remotes?: number;
		indice?: string[];
		trabajo?: string[];
		conflictos?: string[];
	} = {}
): RepositorioGit {
	const HEAD =
		opciones.HEAD === null
			? undefined
			: { name: 'main', commit: 'abc123', upstream: { name: 'main', remote: 'origin' }, ...opciones.HEAD };
	return {
		state: {
			HEAD,
			remotes: Array.from({ length: opciones.remotes ?? 1 }, () => ({})),
			indexChanges: (opciones.indice ?? []).map(cambio),
			workingTreeChanges: (opciones.trabajo ?? []).map(cambio),
			mergeChanges: (opciones.conflictos ?? []).map(cambio),
		},
	};
}

const estado = (parcial: Partial<EstadoGit>): EstadoGit => ({ ...SIN_PENDIENTES, ...parcial });

const dormir = (ms: number) => new Promise((listo) => setTimeout(listo, ms));

type EstadoApi = 'uninitialized' | 'initialized';

/** Una API de Git simulada cuyo estado puede cambiar, como al arrancar VS Code. */
function apiConArranque(estadoInicial: EstadoApi, repositories: RepositorioGit[] = []) {
	const escuchadores: ((estado: EstadoApi) => void)[] = [];
	const contadores = { suscripciones: 0, liberadas: 0 };
	const api: ApiGit = {
		repositories,
		state: estadoInicial,
		onDidChangeState: (escuchador) => {
			escuchadores.push(escuchador);
			contadores.suscripciones++;
			return {
				dispose: () => {
					contadores.liberadas++;
				},
			};
		},
	};
	return { api, contadores, emitir: (nuevo: EstadoApi) => escuchadores.forEach((e) => e(nuevo)) };
}

suite('Estado de Git', () => {
	suite('resumirEstado', () => {
		test('sin API de Git o sin repositorios abiertos no hay pendientes', () => {
			assert.deepStrictEqual(resumirEstado(undefined), SIN_PENDIENTES);
			assert.deepStrictEqual(resumirEstado({ repositories: [] }), SIN_PENDIENTES);
		});

		test('un repositorio al día no tiene pendientes', () => {
			assert.deepStrictEqual(resumirEstado({ repositories: [repo({ HEAD: { ahead: 0 } })] }), SIN_PENDIENTES);
		});

		test('suma los commits sin push de todos los repositorios', () => {
			const api = { repositories: [repo({ HEAD: { ahead: 2 } }), repo({ HEAD: { ahead: 3 } })] };

			assert.strictEqual(resumirEstado(api).sinPush, 5);
		});

		test('cuenta cada archivo con cambios una sola vez', () => {
			const api = {
				repositories: [
					repo({
						// a.ts está en el área de preparación y además se volvió a modificar
						indice: ['a.ts', 'b.ts'],
						trabajo: ['a.ts', 'c.ts'],
						conflictos: ['d.ts'],
					}),
				],
			};

			assert.strictEqual(resumirEstado(api).sinCommit, 4);
		});

		test('detecta una rama con commits que nunca se publicó', () => {
			const api = {
				repositories: [repo({ HEAD: { name: 'nueva', upstream: undefined } })],
			};

			assert.deepStrictEqual(resumirEstado(api).ramasSinPublicar, ['nueva']);
		});

		test('no marca como sin publicar lo que no se puede publicar', () => {
			const api = {
				repositories: [
					// Sin remoto configurado: no hay dónde publicar
					repo({ HEAD: { upstream: undefined }, remotes: 0 }),
					// HEAD desacoplado: no hay nombre de rama
					repo({ HEAD: { name: undefined, upstream: undefined } }),
					// Repositorio recién creado, sin ningún commit
					repo({ HEAD: { commit: undefined, upstream: undefined } }),
					// Repositorio sin HEAD
					repo({ HEAD: null }),
				],
			};

			assert.deepStrictEqual(resumirEstado(api), SIN_PENDIENTES);
		});
	});

	suite('esperarGitListo', () => {
		test('si Git ya terminó de cargar no espera ni se suscribe', async () => {
			const { api, contadores } = apiConArranque('initialized');

			const inicio = Date.now();
			await esperarGitListo(api, 1000);

			assert.ok(Date.now() - inicio < 500);
			assert.strictEqual(contadores.suscripciones, 0);
		});

		test('si Git está arrancando espera a que termine y libera la suscripción', async () => {
			const { api, contadores, emitir } = apiConArranque('uninitialized');
			let terminado = false;

			const espera = esperarGitListo(api, 5000).then(() => {
				terminado = true;
			});
			await dormir(30);
			assert.strictEqual(terminado, false, 'no debe terminar mientras Git sigue cargando');

			emitir('initialized');
			await espera;

			assert.strictEqual(terminado, true);
			assert.strictEqual(contadores.liberadas, 1);
		});

		test('si Git nunca termina de cargar, se rinde al cumplirse el límite', async () => {
			const { api } = apiConArranque('uninitialized');

			const inicio = Date.now();
			await esperarGitListo(api, 60);

			const espera = Date.now() - inicio;
			assert.ok(espera >= 50 && espera < 1000, `esperó ${espera} ms`);
		});

		test('pide el estado solo a los repositorios que todavía no tienen rama leída', async () => {
			const llamadas: string[] = [];
			const nuevo = (nombre: string, conRama: boolean): RepositorioGit => ({
				...repo({ HEAD: conRama ? {} : null }),
				status: async () => {
					llamadas.push(nombre);
				},
			});
			const { api } = apiConArranque('initialized', [nuevo('sin-rama', false), nuevo('con-rama', true)]);

			await esperarGitListo(api, 1000);

			assert.deepStrictEqual(llamadas, ['sin-rama']);
		});

		test('si pedir el estado falla, igual termina y no lanza error', async () => {
			const roto: RepositorioGit = {
				...repo({ HEAD: null }),
				status: async () => {
					throw new Error('git no responde');
				},
			};
			const { api } = apiConArranque('initialized', [roto]);

			await assert.doesNotReject(esperarGitListo(api, 1000));
		});
	});

	suite('describirPendientes', () => {
		test('sin pendientes devuelve una lista vacía', () => {
			assert.deepStrictEqual(describirPendientes(SIN_PENDIENTES), []);
		});

		test('usa singular y plural', () => {
			assert.deepStrictEqual(describirPendientes(estado({ sinPush: 1, sinCommit: 1 })), [
				'1 commit sin push',
				'1 cambio sin commitear',
			]);
			assert.deepStrictEqual(describirPendientes(estado({ sinPush: 3, sinCommit: 2 })), [
				'3 commits sin push',
				'2 cambios sin commitear',
			]);
		});

		test('nombra la rama sin publicar, o cuenta varias', () => {
			assert.deepStrictEqual(describirPendientes(estado({ ramasSinPublicar: ['nueva'] })), [
				'la rama nueva sin publicar',
			]);
			assert.deepStrictEqual(describirPendientes(estado({ ramasSinPublicar: ['a', 'b'] })), [
				'2 ramas sin publicar',
			]);
		});
	});
});

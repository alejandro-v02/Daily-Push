import * as assert from 'assert';
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { Memoria } from '../avisos';
import {
	ARCHIVO_RESCATE,
	debeRescatar,
	describirRescate,
	ejecutarRescate,
	evaluarRescate,
	guardarRepositorio,
	leerRescate,
	ResultadoRescate,
	SituacionRescate,
	validarRepositorio,
} from '../rescate';

const git = (carpeta: string, ...argumentos: string[]) =>
	execFileSync('git', argumentos, { cwd: carpeta, encoding: 'utf8' }).trim();

function carpetaTemporal(): string {
	return fs.mkdtempSync(path.join(os.tmpdir(), 'daily-push-'));
}

/** Un repositorio real en main, con su remoto (otra carpeta) y un primer commit ya subido. */
function repositorioConRemoto() {
	const remoto = carpetaTemporal();
	git(remoto, 'init', '--bare', '-b', 'main');
	const repo = carpetaTemporal();
	git(repo, 'init', '-b', 'main');
	git(repo, 'config', 'user.email', 'prueba@example.com');
	git(repo, 'config', 'user.name', 'Prueba');
	git(repo, 'remote', 'add', 'origin', remoto);
	fs.writeFileSync(path.join(repo, 'README.md'), 'hola\n');
	git(repo, 'add', '.');
	git(repo, 'commit', '-m', 'primer commit');
	git(repo, 'push', '-u', 'origin', 'main');
	return { repo, remoto };
}

function memoria(): Memoria {
	const datos = new Map<string, unknown>();
	return {
		get: <T>(clave: string) => datos.get(clave) as T | undefined,
		update: async (clave, valor) => {
			datos.set(clave, valor);
		},
	};
}

const a = (horas: number, minutos = 0, dia = 16) => new Date(2026, 11, dia, horas, minutos);

suite('Commit de rescate', function () {
	this.timeout(60000);

	suite('debeRescatar', () => {
		const base: SituacionRescate = {
			repositorio: '/repo',
			hoy: 0,
			racha: 5,
			ahora: a(21, 0),
			horaRescate: '21:00',
		};

		test('actúa con repositorio, racha, hoy en 0 y pasada la hora', () => {
			assert.strictEqual(debeRescatar(base), true);
			assert.strictEqual(debeRescatar({ ...base, ahora: a(23, 59) }), true);
		});

		test('no actúa si está desactivado (sin repositorio)', () => {
			assert.strictEqual(debeRescatar({ ...base, repositorio: undefined }), false);
		});

		test('no actúa antes de la hora', () => {
			assert.strictEqual(debeRescatar({ ...base, ahora: a(20, 59) }), false);
		});

		test('no actúa si hoy ya contribuiste', () => {
			assert.strictEqual(debeRescatar({ ...base, hoy: 1 }), false);
		});

		test('no actúa si no hay racha que proteger', () => {
			assert.strictEqual(debeRescatar({ ...base, racha: 0 }), false);
		});

		test('solo una vez al día, y al día siguiente vuelve a poder', () => {
			assert.strictEqual(debeRescatar({ ...base, ultimoIntento: '2026-12-16' }), false);
			assert.strictEqual(debeRescatar({ ...base, ultimoIntento: '2026-12-15' }), true);
		});
	});

	suite('validarRepositorio', () => {
		test('acepta un repositorio en main con remoto y correo', async () => {
			assert.deepStrictEqual(await validarRepositorio(repositorioConRemoto().repo), { ok: true });
		});

		test('rechaza una carpeta que no es un repositorio', async () => {
			const resultado = await validarRepositorio(carpetaTemporal());

			assert.ok(!resultado.ok && resultado.motivo.includes('no es un repositorio'));
		});

		test('rechaza otra rama que no sea main', async () => {
			const { repo } = repositorioConRemoto();
			git(repo, 'checkout', '-q', '-b', 'otra');

			const resultado = await validarRepositorio(repo);

			assert.ok(!resultado.ok && resultado.motivo.includes('rama main'));
		});

		test('rechaza un repositorio sin remoto origin', async () => {
			const { repo } = repositorioConRemoto();
			git(repo, 'remote', 'remove', 'origin');

			const resultado = await validarRepositorio(repo);

			assert.ok(!resultado.ok && resultado.motivo.includes('origin'));
		});
	});

	suite('ejecutarRescate con git real', () => {
		test('hace un commit de un solo archivo con la hora real y lo sube a main', async () => {
			const { repo, remoto } = repositorioConRemoto();

			const resultado = await ejecutarRescate(repo, a(21, 5));

			assert.deepStrictEqual(resultado, { tipo: 'ok' });
			assert.strictEqual(git(remoto, 'log', '-1', '--format=%s', 'main'), 'chore: commit automático de Daily Push (2026-12-16)');
			assert.strictEqual(git(remoto, 'rev-list', '--count', 'main'), '2');
			assert.strictEqual(git(remoto, 'show', '--name-only', '--format=', 'main'), ARCHIVO_RESCATE);
			assert.strictEqual(git(remoto, 'log', '-1', '--format=%ae', 'main'), 'prueba@example.com');
			const contenido = fs.readFileSync(path.join(repo, ...ARCHIVO_RESCATE.split('/')), 'utf8');
			assert.ok(contenido.includes('2026-12-16 21:05'));
		});

		test('no se lleva los demás archivos, ni los preparados ni los modificados', async () => {
			const { repo, remoto } = repositorioConRemoto();
			fs.writeFileSync(path.join(repo, 'secreto.txt'), 'no subir\n');
			git(repo, 'add', 'secreto.txt');
			fs.writeFileSync(path.join(repo, 'README.md'), 'cambio a medias\n');

			await ejecutarRescate(repo);

			assert.strictEqual(git(remoto, 'show', '--name-only', '--format=', 'main'), ARCHIVO_RESCATE);
			// (el ayudante recorta los espacios del principio, por eso no se busca " M")
			const estado = git(repo, 'status', '--porcelain');
			assert.ok(estado.includes('A  secreto.txt'), 'sigue preparado');
			assert.ok(estado.includes('M README.md'), 'sigue modificado');
		});

		test('si no se puede subir, deja el commit local y lo dice', async () => {
			const { repo } = repositorioConRemoto();
			git(repo, 'remote', 'set-url', 'origin', path.join(os.tmpdir(), 'no-existe-daily-push'));

			const resultado = await ejecutarRescate(repo);

			assert.strictEqual(resultado.tipo, 'no-subido');
			assert.ok(git(repo, 'log', '-1', '--format=%s').startsWith('chore: commit automático de Daily Push ('));
			assert.strictEqual(git(repo, 'rev-list', '--count', 'main'), '2', 'el commit quedó en tu equipo');
		});

		test('con commits tuyos sin push no hace nada: no los publica por ti', async () => {
			const { repo, remoto } = repositorioConRemoto();
			fs.writeFileSync(path.join(repo, 'borrador.txt'), 'a medias\n');
			git(repo, 'add', '.');
			git(repo, 'commit', '-q', '-m', 'trabajo a medias');

			const resultado = await ejecutarRescate(repo);

			assert.ok(resultado.tipo === 'omitido' && resultado.motivo.includes('sin push'));
			assert.strictEqual(git(remoto, 'rev-list', '--count', 'main'), '1', 'nada se publicó');
			assert.strictEqual(git(repo, 'rev-list', '--count', 'main'), '2', 'no se agregó otro commit');
		});

		test('si el remoto va por delante no deja un commit que no se podría subir', async () => {
			const { repo, remoto } = repositorioConRemoto();
			// Otro equipo sube un commit al mismo remoto
			const otro = carpetaTemporal();
			git(otro, 'clone', '-q', remoto, '.');
			git(otro, 'config', 'user.email', 'prueba@example.com');
			git(otro, 'config', 'user.name', 'Prueba');
			fs.writeFileSync(path.join(otro, 'otro.txt'), 'desde otro equipo\n');
			git(otro, 'add', '.');
			git(otro, 'commit', '-q', '-m', 'desde otro equipo');
			git(otro, 'push', '-q', 'origin', 'main');

			const resultado = await ejecutarRescate(repo);

			assert.ok(resultado.tipo === 'omitido' && resultado.motivo.includes('atrasada'));
			assert.strictEqual(git(repo, 'rev-list', '--count', 'main'), '1', 'no se hizo commit local');
		});

		test('en otra rama no hace nada', async () => {
			const { repo, remoto } = repositorioConRemoto();
			git(repo, 'checkout', '-q', '-b', 'otra');

			const resultado = await ejecutarRescate(repo);

			assert.strictEqual(resultado.tipo, 'omitido');
			assert.strictEqual(git(remoto, 'rev-list', '--count', 'main'), '1');
		});
	});

	suite('evaluarRescate', () => {
		const falso = () => {
			const llamadas: string[] = [];
			const rescatar = async (repositorio: string): Promise<ResultadoRescate> => {
				llamadas.push(repositorio);
				return { tipo: 'ok' };
			};
			return { llamadas, rescatar };
		};

		test('sin repositorio autorizado no hace nada', async () => {
			const { llamadas, rescatar } = falso();

			const resultado = await evaluarRescate({
				memoria: memoria(),
				racha: 5,
				hoy: 0,
				horaRescate: '21:00',
				ahora: a(22),
				rescatar,
			});

			assert.strictEqual(resultado, undefined);
			assert.deepStrictEqual(llamadas, []);
		});

		test('con permiso actúa una sola vez al día aunque se revise muchas veces', async () => {
			const { llamadas, rescatar } = falso();
			const m = memoria();
			await guardarRepositorio(m, '/mi/repo');
			const revisar = (ahora: Date) =>
				evaluarRescate({ memoria: m, racha: 5, hoy: 0, horaRescate: '21:00', ahora, rescatar });

			assert.deepStrictEqual(await revisar(a(21, 0)), { tipo: 'ok' });
			assert.strictEqual(await revisar(a(21, 10)), undefined);
			assert.strictEqual(await revisar(a(23, 0)), undefined);
			assert.deepStrictEqual(llamadas, ['/mi/repo']);

			assert.deepStrictEqual(await revisar(a(21, 0, 17)), { tipo: 'ok' });
			assert.strictEqual(llamadas.length, 2);
		});

		test('si el rescate falla, igual no se repite ese día', async () => {
			const m = memoria();
			await guardarRepositorio(m, '/mi/repo');
			let intentos = 0;
			const rescatar = async (): Promise<ResultadoRescate> => {
				intentos++;
				return { tipo: 'error', mensaje: 'fallo' };
			};
			const revisar = () =>
				evaluarRescate({ memoria: m, racha: 5, hoy: 0, horaRescate: '21:00', ahora: a(22), rescatar });

			await revisar();
			await revisar();

			assert.strictEqual(intentos, 1);
		});

		test('describe si está activado, a qué hora y en qué repositorio', async () => {
			const m = memoria();
			assert.strictEqual(describirRescate(m, '21:00'), 'Commit de rescate desactivado.');

			await guardarRepositorio(m, '/mi/repo');

			assert.strictEqual(describirRescate(m, '21:00'), 'Commit de rescate activado a las 21:00 en /mi/repo.');
		});

		test('desactivar borra el permiso y conserva lo demás', async () => {
			const m = memoria();
			await guardarRepositorio(m, '/mi/repo');
			await guardarRepositorio(m, undefined);

			assert.strictEqual(leerRescate(m).repositorio, undefined);
		});
	});
});

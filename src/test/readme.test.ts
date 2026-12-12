import * as assert from 'assert';
import * as vscode from 'vscode';
import { crearReadme, plantillaReadme, tieneReadme, tituloDeProyecto } from '../readme';

const CARPETA = vscode.Uri.file('/proyectos/mi-proyecto_v2');

/** Dependencias en memoria que registran lo que se escribe y se abre. */
function simulacro(nombres: string[], carpeta: vscode.Uri | null = CARPETA) {
	const registro = { escritos: [] as { ruta: string; texto: string }[], abiertos: [] as string[] };
	return {
		registro,
		deps: {
			carpeta: () => carpeta ?? undefined,
			nombresEn: async () => nombres,
			escribir: async (archivo: vscode.Uri, texto: string) => {
				registro.escritos.push({ ruta: archivo.path, texto });
			},
			abrir: async (archivo: vscode.Uri) => {
				registro.abiertos.push(archivo.path);
			},
		},
	};
}

suite('README', () => {
	test('tieneReadme reconoce README con cualquier mayúscula o extensión', () => {
		assert.strictEqual(tieneReadme(['src', 'README.md']), true);
		assert.strictEqual(tieneReadme(['readme.txt']), true);
		assert.strictEqual(tieneReadme(['Readme']), true);
	});

	test('tieneReadme no confunde otros archivos con un README', () => {
		assert.strictEqual(tieneReadme([]), false);
		assert.strictEqual(tieneReadme(['src', 'package.json', 'README.md.bak', 'leeme.md']), false);
		assert.strictEqual(tieneReadme(['docs-readme.md']), false);
	});

	test('el título sale del nombre de la carpeta', () => {
		assert.strictEqual(tituloDeProyecto('mi-proyecto_v2'), 'mi proyecto v2');
		assert.strictEqual(tituloDeProyecto('Daily Push'), 'Daily Push');
		assert.strictEqual(tituloDeProyecto(''), 'Mi proyecto');
		assert.strictEqual(tituloDeProyecto('--'), 'Mi proyecto');
	});

	test('la plantilla trae los apartados básicos', () => {
		const texto = plantillaReadme('mi-proyecto');

		assert.ok(texto.startsWith('# mi proyecto\n'));
		for (const apartado of ['## Instalación', '## Uso', '## Contribuir', '## Licencia']) {
			assert.ok(texto.includes(apartado), `falta ${apartado}`);
		}
		assert.ok(texto.endsWith('\n'));
	});

	suite('crearReadme', () => {
		test('sin carpeta abierta no hace nada', async () => {
			const { deps, registro } = simulacro([], null);

			assert.strictEqual(await crearReadme(deps), 'sin-carpeta');
			assert.deepStrictEqual(registro.escritos, []);
			assert.deepStrictEqual(registro.abiertos, []);
		});

		test('crea README.md con la plantilla y lo abre', async () => {
			const { deps, registro } = simulacro(['src', 'package.json']);

			assert.strictEqual(await crearReadme(deps), 'creado');
			assert.strictEqual(registro.escritos.length, 1);
			assert.strictEqual(registro.escritos[0].ruta, '/proyectos/mi-proyecto_v2/README.md');
			assert.ok(registro.escritos[0].texto.startsWith('# mi proyecto v2\n'));
			assert.deepStrictEqual(registro.abiertos, ['/proyectos/mi-proyecto_v2/README.md']);
		});

		test('nunca sobrescribe un README existente: solo lo abre', async () => {
			const { deps, registro } = simulacro(['readme.md', 'src']);

			assert.strictEqual(await crearReadme(deps), 'ya-existe');
			assert.deepStrictEqual(registro.escritos, []);
			assert.deepStrictEqual(registro.abiertos, ['/proyectos/mi-proyecto_v2/readme.md']);
		});

		test('si falla la escritura devuelve error en vez de lanzarlo', async () => {
			const { deps } = simulacro([]);
			const consola = console.error;
			console.error = () => {};
			try {
				const resultado = await crearReadme({
					...deps,
					escribir: async () => {
						throw new Error('disco lleno');
					},
				});

				assert.strictEqual(resultado, 'error');
			} finally {
				console.error = consola;
			}
		});
	});
});

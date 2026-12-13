import * as assert from 'assert';
import * as vscode from 'vscode';
import {
	buscarPendientes,
	elementoDeIdea,
	elementoDeSelector,
	ideasGenerales,
	extraerPendientes,
	LIMITES,
	mostrarIdeas,
	OrigenArchivos,
	Pendiente,
	SIN_DESCRIPCION,
} from '../ideas';

const archivoFalso = (nombre: string) => ({ uri: vscode.Uri.file(`/proyecto/${nombre}`), archivo: nombre });

/** Un origen con archivos en memoria; los que valen undefined simulan binarios o ilegibles. */
function origenCon(archivos: Record<string, string | undefined | Error>): OrigenArchivos {
	return {
		listar: async () => Object.keys(archivos).map(archivoFalso),
		leer: async (uri) => {
			const contenido = archivos[uri.path.replace('/proyecto/', '')];
			if (contenido instanceof Error) {
				throw contenido;
			}
			return contenido;
		},
	};
}

suite('extraerPendientes', () => {
	test('encuentra TODO y FIXME en comentarios, con su línea', () => {
		const texto = ['const a = 1;', '// TODO: validar la entrada', 'let b;', '# FIXME arreglar el cálculo'].join('\n');

		assert.deepStrictEqual(extraerPendientes(texto), [
			{ etiqueta: 'TODO', linea: 2, texto: 'validar la entrada' },
			{ etiqueta: 'FIXME', linea: 4, texto: 'arreglar el cálculo' },
		]);
	});

	test('admite los estilos de comentario más comunes', () => {
		const estilos = [
			'// TODO uno',
			'/* TODO uno */',
			' * TODO uno',
			'# TODO uno',
			'<!-- TODO uno -->',
			'-- TODO uno',
			'    //TODO: uno',
		];
		for (const estilo of estilos) {
			const [pendiente] = extraerPendientes(estilo);
			assert.strictEqual(pendiente?.texto, 'uno', `falló con: ${estilo}`);
		}
	});

	test('ignora el autor entre paréntesis y los separadores', () => {
		assert.strictEqual(extraerPendientes('// TODO(alex): revisar esto')[0].texto, 'revisar esto');
		assert.strictEqual(extraerPendientes('// FIXME - revisar esto')[0].texto, 'revisar esto');
	});

	test('una etiqueta sin descripción usa un texto por defecto', () => {
		assert.strictEqual(extraerPendientes('// TODO')[0].texto, SIN_DESCRIPCION);
		assert.strictEqual(extraerPendientes('/* FIXME: */')[0].texto, SIN_DESCRIPCION);
	});

	test('no confunde variables ni frases con una tarea pendiente', () => {
		const texto = [
			'const todos = [];',
			'const TODOS = 3;',
			'function mostrarTODO() {}',
			'// esto no es un todo en minúsculas',
			'const mensaje = "TODO: esto es un texto, no un comentario";',
		].join('\n');

		assert.deepStrictEqual(extraerPendientes(texto), []);
	});

	test('cuenta bien las líneas con saltos de línea de Windows', () => {
		const texto = 'uno\r\n// TODO: dos\r\ntres\r\n// FIXME: cuatro';

		assert.deepStrictEqual(
			extraerPendientes(texto).map((p) => p.linea),
			[2, 4]
		);
	});

	test('un texto vacío no tiene pendientes', () => {
		assert.deepStrictEqual(extraerPendientes(''), []);
	});
});

suite('buscarPendientes', () => {
	test('junta los pendientes de varios archivos con su ruta y los ordena', async () => {
		const origen = origenCon({
			'b.ts': '// TODO: segundo\n// FIXME: urgente',
			'a.ts': '// TODO: primero',
		});

		const { pendientes, incompleto } = await buscarPendientes(origen);

		assert.strictEqual(incompleto, false);
		assert.deepStrictEqual(
			pendientes.map((p) => `${p.etiqueta} ${p.archivo}:${p.linea}`),
			['FIXME b.ts:2', 'TODO a.ts:1', 'TODO b.ts:1']
		);
	});

	test('salta los archivos que no se pueden leer sin fallar', async () => {
		const origen = origenCon({
			'roto.ts': new Error('sin permisos'),
			'binario.ts': undefined,
			'bueno.ts': '// TODO: sí',
		});

		const { pendientes } = await buscarPendientes(origen);

		assert.deepStrictEqual(
			pendientes.map((p) => p.archivo),
			['bueno.ts']
		);
	});

	test('un proyecto sin pendientes devuelve una lista vacía', async () => {
		const { pendientes, incompleto } = await buscarPendientes(origenCon({ 'a.ts': 'const a = 1;' }));

		assert.deepStrictEqual(pendientes, []);
		assert.strictEqual(incompleto, false);
	});

	test('respeta el límite de pendientes y avisa de que hay más', async () => {
		const muchos = Array.from({ length: 5 }, (_, i) => `// TODO: tarea ${i}`).join('\n');

		const { pendientes, incompleto } = await buscarPendientes(origenCon({ 'a.ts': muchos }), {
			...LIMITES,
			pendientes: 3,
		});

		assert.strictEqual(pendientes.length, 3);
		assert.strictEqual(incompleto, true);
	});

	test('respeta el límite de archivos y avisa de que quedaron fuera', async () => {
		const origen = origenCon({
			'a.ts': '// TODO: a',
			'b.ts': '// TODO: b',
			'c.ts': '// TODO: c',
		});

		const { pendientes, incompleto } = await buscarPendientes(origen, { ...LIMITES, archivos: 2 });

		assert.strictEqual(pendientes.length, 2);
		assert.strictEqual(incompleto, true);
	});

	test('lee todos los archivos aunque pasen del tamaño de un grupo', async () => {
		const archivos: Record<string, string> = {};
		for (let i = 0; i < 7; i++) {
			archivos[`f${i}.ts`] = `// TODO: ${i}`;
		}

		const { pendientes } = await buscarPendientes(origenCon(archivos), { ...LIMITES, lecturasEnParalelo: 3 });

		assert.strictEqual(pendientes.length, 7);
	});
});

suite('ideasGenerales', () => {
	const titulos = (nombres: string[]) => ideasGenerales(nombres).map((i) => i.titulo);

	test('en un proyecto vacío sugiere primero README, .gitignore y licencia', () => {
		assert.deepStrictEqual(titulos([]).slice(0, 3), [
			'Crear un README',
			'Agregar un .gitignore',
			'Agregar una licencia',
		]);
	});

	test('solo la idea del README se puede hacer sola', () => {
		const conAccion = ideasGenerales([]).filter((i) => i.accion);

		assert.deepStrictEqual(
			conAccion.map((i) => i.accion),
			['crear-readme']
		);
	});

	test('no sugiere lo que el proyecto ya tiene', () => {
		const lista = titulos(['readme.md', '.GITIGNORE', 'LICENSE.txt']);

		assert.ok(!lista.includes('Crear un README'));
		assert.ok(!lista.includes('Agregar un .gitignore'));
		assert.ok(!lista.includes('Agregar una licencia'));
	});

	test('reconoce la grafía LICENCE y siempre incluye ideas generales', () => {
		const lista = titulos(['README.md', '.gitignore', 'LICENCE']);

		assert.ok(!lista.includes('Agregar una licencia'));
		assert.ok(lista.length >= 5, 'las ideas generales nunca se acaban');
	});

	test('el elemento del selector muestra título y detalle', () => {
		const elemento = elementoDeIdea(ideasGenerales(['README.md', '.gitignore', 'LICENSE'])[0]);

		assert.strictEqual(elemento.label, 'Documentar una función');
		assert.ok(elemento.detail && elemento.detail.length > 10);
	});
});

suite('mostrarIdeas', () => {
	const pendiente: Pendiente = {
		...archivoFalso('src/x.ts'),
		etiqueta: 'TODO',
		linea: 12,
		texto: 'escribir una prueba',
	};

	test('el elemento del selector muestra la tarea y su ubicación', () => {
		const elemento = elementoDeSelector(pendiente);

		assert.strictEqual(elemento.label, 'TODO: escribir una prueba');
		assert.strictEqual(elemento.description, 'src/x.ts:12');
		assert.strictEqual(elemento.pendiente, pendiente);
	});

	test('sin carpeta abierta avisa y no busca nada', async () => {
		const avisos: string[] = [];
		let buscado = false;

		const abierto = await mostrarIdeas({
			hayProyecto: () => false,
			origen: {
				listar: async () => {
					buscado = true;
					return [];
				},
				leer: async () => undefined,
			},
			avisar: (mensaje) => avisos.push(mensaje),
		});

		assert.strictEqual(abierto, undefined);
		assert.strictEqual(buscado, false);
		assert.strictEqual(avisos.length, 1);
	});

	test('si no hay TODO ni FIXME no abre el selector de tareas y ofrece ideas generales', async () => {
		let selectorDeTareas = false;
		let ideasOfrecidas: string[] = [];
		let titulo = '';

		const resultado = await mostrarIdeas({
			hayProyecto: () => true,
			origen: origenCon({ 'a.ts': 'const a = 1;' }),
			nombresEnRaiz: async () => ['README.md', '.gitignore', 'LICENSE'],
			elegir: async () => {
				selectorDeTareas = true;
				return undefined;
			},
			elegirIdea: async (elementos, t) => {
				ideasOfrecidas = elementos.map((e) => e.label);
				titulo = t;
				return undefined;
			},
		});

		assert.strictEqual(resultado, undefined);
		assert.strictEqual(selectorDeTareas, false);
		assert.ok(titulo.includes('No encontré TODO ni FIXME'));
		assert.ok(ideasOfrecidas.includes('Escribir un test pequeño'));
	});

	test('elegir "Crear un README" lo crea y lo avisa', async () => {
		const avisos: string[] = [];
		let creado = 0;

		await mostrarIdeas({
			hayProyecto: () => true,
			origen: origenCon({}),
			nombresEnRaiz: async () => ['src'],
			elegirIdea: async (elementos) => elementos.find((e) => e.idea.accion === 'crear-readme'),
			crearReadme: async () => {
				creado++;
				return 'creado';
			},
			avisar: (mensaje) => avisos.push(mensaje),
		});

		assert.strictEqual(creado, 1);
		assert.ok(avisos[0].includes('README.md creado'));
	});

	test('si crear el README falla, lo dice', async () => {
		const avisos: string[] = [];

		await mostrarIdeas({
			hayProyecto: () => true,
			origen: origenCon({}),
			nombresEnRaiz: async () => [],
			elegirIdea: async (elementos) => elementos[0],
			crearReadme: async () => 'error',
			avisar: (mensaje) => avisos.push(mensaje),
		});

		assert.ok(avisos[0].includes('no se pudo crear'));
	});

	test('elegir otra idea general muestra su detalle sin crear nada', async () => {
		const avisos: string[] = [];
		let creado = false;

		await mostrarIdeas({
			hayProyecto: () => true,
			origen: origenCon({}),
			nombresEnRaiz: async () => ['README.md', '.gitignore', 'LICENSE'],
			elegirIdea: async (elementos) => elementos[0],
			crearReadme: async () => {
				creado = true;
				return 'creado';
			},
			avisar: (mensaje) => avisos.push(mensaje),
		});

		assert.strictEqual(creado, false);
		assert.ok(avisos[0].includes('Documentar una función'));
	});

	test('cerrar el selector de ideas sin elegir no hace nada', async () => {
		const avisos: string[] = [];

		await mostrarIdeas({
			hayProyecto: () => true,
			origen: origenCon({}),
			nombresEnRaiz: async () => [],
			elegirIdea: async () => undefined,
			avisar: (mensaje) => avisos.push(mensaje),
		});

		assert.deepStrictEqual(avisos, []);
	});

	test('abre en su línea el pendiente que elijas', async () => {
		const abiertos: Pendiente[] = [];
		let titulo = '';

		const resultado = await mostrarIdeas({
			hayProyecto: () => true,
			origen: origenCon({ 'a.ts': 'x\n// TODO: uno\n// FIXME: dos' }),
			elegir: async (elementos, t) => {
				titulo = t;
				return elementos[0];
			},
			abrir: async (p) => {
				abiertos.push(p);
			},
		});

		assert.strictEqual(titulo, 'Tareas pendientes (2)');
		assert.strictEqual(resultado?.texto, 'dos', 'el FIXME va primero');
		assert.strictEqual(abiertos.length, 1);
		assert.strictEqual(abiertos[0].linea, 3);
	});

	test('si cierras el selector sin elegir, no abre nada', async () => {
		let abierto = false;

		const resultado = await mostrarIdeas({
			hayProyecto: () => true,
			origen: origenCon({ 'a.ts': '// TODO: uno' }),
			elegir: async () => undefined,
			abrir: async () => {
				abierto = true;
			},
		});

		assert.strictEqual(resultado, undefined);
		assert.strictEqual(abierto, false);
	});

	test('si la búsqueda falla, avisa en vez de lanzar un error', async () => {
		const avisos: string[] = [];
		const consola = console.error;
		console.error = () => {};
		try {
			const resultado = await mostrarIdeas({
				hayProyecto: () => true,
				origen: {
					listar: async () => {
						throw new Error('fallo');
					},
					leer: async () => undefined,
				},
				avisar: (mensaje) => avisos.push(mensaje),
			});

			assert.strictEqual(resultado, undefined);
			assert.strictEqual(avisos.length, 1);
		} finally {
			console.error = consola;
		}
	});
});

suite('TODO dentro de cadenas de texto', () => {
	test('no lista los ejemplos escritos entre comillas', () => {
		const lineas = [
			"const a = '// TODO: uno';",
			'const b = "# FIXME dos";',
			'const c = `<!-- TODO tres -->`;',
			"const d = ['// TODO: cuatro', 'x'];",
			"const e = 'con \\' comilla // TODO cinco';",
		];
		for (const linea of lineas) {
			assert.deepStrictEqual(extraerPendientes(linea), [], `falló con: ${linea}`);
		}
	});

	test('sí lista el comentario que va después de una cadena', () => {
		const [pendiente] = extraerPendientes("const url = 'http://x'; // TODO: usar https");

		assert.strictEqual(pendiente?.texto, 'usar https');
	});

	test('si hay un ejemplo en una cadena y luego un comentario real, toma el real', () => {
		const [pendiente] = extraerPendientes("probar('// TODO: falso'); // FIXME: verdadero");

		assert.strictEqual(pendiente?.etiqueta, 'FIXME');
		assert.strictEqual(pendiente?.texto, 'verdadero');
	});

	test('un apóstrofo en una palabra no esconde la tarea', () => {
		assert.strictEqual(extraerPendientes("it's here -- TODO: revisar").length, 1);
		assert.strictEqual(extraerPendientes(" * el 'modo' rápido // TODO: medir").length, 1);
	});
});

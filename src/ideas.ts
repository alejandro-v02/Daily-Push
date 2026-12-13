// Ideas para un commit real: TODOs del código y tareas pequeñas sugeridas.
// Esta parte lee los comentarios TODO y FIXME; las sugerencias generales llegan el día 16.
import * as vscode from 'vscode';
import { crearReadme, ResultadoReadme, tieneReadme } from './readme';

export type EtiquetaPendiente = 'TODO' | 'FIXME';

export interface PendienteEnTexto {
	etiqueta: EtiquetaPendiente;
	/** Número de línea, empezando en 1 */
	linea: number;
	texto: string;
}

export const SIN_DESCRIPCION = '(sin descripción)';

// Solo cuenta si va dentro de un comentario (//, /*, *, #, <!-- o --) y en mayúsculas,
// para no confundir una variable llamada "todos" o una frase normal con una tarea.
// Admite "TODO: algo", "TODO algo", "TODO(alex): algo" y "FIXME - algo".
const PATRON = /(?:\/\/|\/\*|\*|#|<!--|--)\s*(TODO|FIXME)\b(?:\([^)]*\))?[\s:-]*(.*)$/;

// Cierres de comentario que no son parte de la descripción
const CIERRE = /\s*(?:\*\/|-->)\s*$/;

/** Un TODO o FIXME encontrado en un archivo del proyecto. */
export interface Pendiente extends PendienteEnTexto {
	uri: vscode.Uri;
	/** Ruta relativa a la carpeta del proyecto, para mostrarla */
	archivo: string;
}

/** De dónde salen los archivos: se separa para poder probar la búsqueda sin un proyecto real. */
export interface OrigenArchivos {
	listar(): Promise<{ uri: vscode.Uri; archivo: string }[]>;
	/** Devuelve undefined si el archivo no se puede leer o no es texto */
	leer(uri: vscode.Uri): Promise<string | undefined>;
}

export const LIMITES = {
	archivos: 500,
	bytesPorArchivo: 200_000,
	pendientes: 100,
	lecturasEnParalelo: 25,
};

export interface ResultadoBusqueda {
	pendientes: Pendiente[];
	/** true si se alcanzó algún límite y puede haber más sin mostrar */
	incompleto: boolean;
}

// FIXME primero: suele ser más urgente que un TODO
const ORDEN_ETIQUETA: Record<EtiquetaPendiente, number> = { FIXME: 0, TODO: 1 };

export function ordenarPendientes(pendientes: Pendiente[]): Pendiente[] {
	return [...pendientes].sort(
		(a, b) =>
			ORDEN_ETIQUETA[a.etiqueta] - ORDEN_ETIQUETA[b.etiqueta] ||
			a.archivo.localeCompare(b.archivo) ||
			a.linea - b.linea
	);
}

/** Recorre los archivos del origen y junta sus TODO y FIXME, sin lanzar errores por un archivo ilegible. */
export async function buscarPendientes(
	origen: OrigenArchivos,
	limites = LIMITES
): Promise<ResultadoBusqueda> {
	const archivos = await origen.listar();
	let incompleto = archivos.length > limites.archivos;
	const revisables = archivos.slice(0, limites.archivos);
	const encontrados: Pendiente[] = [];

	for (let i = 0; i < revisables.length; i += limites.lecturasEnParalelo) {
		const grupo = revisables.slice(i, i + limites.lecturasEnParalelo);
		const textos = await Promise.all(
			grupo.map(async ({ uri }) => {
				try {
					return await origen.leer(uri);
				} catch {
					return undefined;
				}
			})
		);
		grupo.forEach(({ uri, archivo }, posicion) => {
			const texto = textos[posicion];
			if (texto === undefined) {
				return;
			}
			for (const pendiente of extraerPendientes(texto)) {
				encontrados.push({ ...pendiente, uri, archivo });
			}
		});
	}

	const ordenados = ordenarPendientes(encontrados);
	if (ordenados.length > limites.pendientes) {
		incompleto = true;
	}
	return { pendientes: ordenados.slice(0, limites.pendientes), incompleto };
}

// Solo archivos de código y texto: así no se leen imágenes ni binarios
const EXTENSIONES =
	'ts,tsx,js,jsx,mjs,cjs,py,java,kt,swift,c,h,cpp,hpp,cs,go,rs,rb,php,sh,ps1,sql,html,css,scss,vue,svelte,md,yml,yaml,json,toml';
const INCLUIR = `**/*.{${EXTENSIONES}}`;
const EXCLUIR =
	'**/{node_modules,.git,out,dist,build,.vscode-test,coverage,.next,target,vendor,__pycache__}/**';

/** Los archivos de las carpetas abiertas en VS Code, sin dependencias ni carpetas generadas. */
export const origenDelProyecto: OrigenArchivos = {
	async listar() {
		// Uno de más, para saber si hay archivos que quedaron fuera
		const uris = await vscode.workspace.findFiles(INCLUIR, EXCLUIR, LIMITES.archivos + 1);
		return uris.map((uri) => ({ uri, archivo: vscode.workspace.asRelativePath(uri, false) }));
	},
	async leer(uri) {
		const bytes = await vscode.workspace.fs.readFile(uri);
		// Un archivo enorme o con bytes nulos es casi seguro un binario o código generado
		if (bytes.length > LIMITES.bytesPorArchivo || bytes.includes(0)) {
			return undefined;
		}
		return new TextDecoder('utf-8').decode(bytes);
	},
};

export interface ElementoSelector extends vscode.QuickPickItem {
	pendiente: Pendiente;
}

export function elementoDeSelector(pendiente: Pendiente): ElementoSelector {
	return {
		label: `${pendiente.etiqueta}: ${pendiente.texto}`,
		description: `${pendiente.archivo}:${pendiente.linea}`,
		pendiente,
	};
}

/** Una tarea pequeña que sirve de commit cuando el código no trae TODO ni FIXME. */
export interface Idea {
	titulo: string;
	detalle: string;
	/** Si la idea se puede hacer sola desde la extensión */
	accion?: 'crear-readme';
}

const IDEAS_SIEMPRE: Idea[] = [
	{
		titulo: 'Documentar una función',
		detalle: 'Elige una función sin explicar y escribe un comentario breve de qué hace y qué devuelve.',
	},
	{
		titulo: 'Escribir un test pequeño',
		detalle: 'Agrega una prueba para un caso límite que hoy nadie comprueba.',
	},
	{
		titulo: 'Mejorar un mensaje de error',
		detalle: 'Busca un error genérico y explica qué pasó y cómo se arregla.',
	},
	{
		titulo: 'Renombrar algo confuso',
		detalle: 'Cambia el nombre de una variable o función para que se entienda sola.',
	},
	{
		titulo: 'Borrar código sin usar',
		detalle: 'Quita una función, import o bloque comentado que ya nadie necesita.',
	},
];

/**
 * Ideas generales para hoy. Las que dependen del proyecto (README, .gitignore, licencia)
 * van primero, pero solo si ese archivo todavía no existe en la carpeta principal.
 */
export function ideasGenerales(nombresEnRaiz: string[]): Idea[] {
	const nombres = nombresEnRaiz.map((nombre) => nombre.toLowerCase());
	const ideas: Idea[] = [];

	if (!tieneReadme(nombresEnRaiz)) {
		ideas.push({
			titulo: 'Crear un README',
			detalle: 'Tu proyecto no tiene README: crea uno con una plantilla lista para completar.',
			accion: 'crear-readme',
		});
	}
	if (!nombres.includes('.gitignore')) {
		ideas.push({
			titulo: 'Agregar un .gitignore',
			detalle: 'Evita subir carpetas como node_modules o archivos de configuración local.',
		});
	}
	if (!nombres.some((nombre) => /^(license|licence)(\.[a-z]+)?$/.test(nombre))) {
		ideas.push({
			titulo: 'Agregar una licencia',
			detalle: 'Un archivo LICENSE dice qué se puede hacer con tu código (por ejemplo MIT).',
		});
	}

	return [...ideas, ...IDEAS_SIEMPRE];
}

export interface ElementoIdea extends vscode.QuickPickItem {
	idea: Idea;
}

export function elementoDeIdea(idea: Idea): ElementoIdea {
	return { label: idea.titulo, detail: idea.detalle, idea };
}

export interface DependenciasIdeas {
	origen: OrigenArchivos;
	hayProyecto: () => boolean;
	elegir: (elementos: ElementoSelector[], titulo: string) => Thenable<ElementoSelector | undefined>;
	abrir: (pendiente: Pendiente) => Thenable<unknown>;
	avisar: (mensaje: string) => unknown;
	/** Nombres de los archivos y carpetas de la carpeta principal; vacío si no se pueden leer */
	nombresEnRaiz: () => Promise<string[]>;
	elegirIdea: (elementos: ElementoIdea[], titulo: string) => Thenable<ElementoIdea | undefined>;
	crearReadme: () => Promise<ResultadoReadme>;
}

const REALES: DependenciasIdeas = {
	origen: origenDelProyecto,
	hayProyecto: () => (vscode.workspace.workspaceFolders?.length ?? 0) > 0,
	nombresEnRaiz: async () => {
		const carpeta = vscode.workspace.workspaceFolders?.[0]?.uri;
		if (!carpeta) {
			return [];
		}
		try {
			return (await vscode.workspace.fs.readDirectory(carpeta)).map(([nombre]) => nombre);
		} catch {
			return [];
		}
	},
	elegirIdea: (elementos, titulo) =>
		vscode.window.showQuickPick(elementos, {
			title: titulo,
			placeHolder: 'Elige una tarea pequeña para convertirla en el commit de hoy',
		}),
	crearReadme: () => crearReadme(),
	elegir: (elementos, titulo) =>
		vscode.window.showQuickPick(elementos, {
			title: titulo,
			placeHolder: 'Elige una tarea pendiente para abrirla y convertirla en un commit',
			matchOnDescription: true,
		}),
	abrir: async (pendiente) => {
		const documento = await vscode.workspace.openTextDocument(pendiente.uri);
		const posicion = new vscode.Position(pendiente.linea - 1, 0);
		await vscode.window.showTextDocument(documento, {
			selection: new vscode.Range(posicion, posicion),
		});
	},
	avisar: (mensaje) => vscode.window.showInformationMessage(mensaje),
};

/** Sin TODO ni FIXME: propone tareas pequeñas y hace sola la que se pueda (crear el README). */
async function ofrecerIdeasGenerales(deps: DependenciasIdeas): Promise<void> {
	const ideas = ideasGenerales(await deps.nombresEnRaiz());
	const elegida = await deps.elegirIdea(
		ideas.map(elementoDeIdea),
		'No encontré TODO ni FIXME: ideas para tu commit de hoy'
	);
	if (!elegida) {
		return;
	}

	if (elegida.idea.accion === 'crear-readme') {
		const resultado = await deps.crearReadme();
		if (resultado === 'creado') {
			deps.avisar('Daily Push: README.md creado. Complétalo y haz tu commit de hoy.');
		} else if (resultado === 'error') {
			deps.avisar('Daily Push: no se pudo crear el README.');
		}
		return;
	}
	deps.avisar(`Daily Push: ${elegida.idea.titulo}. ${elegida.idea.detalle}`);
}

/**
 * Comando "Ideas para un commit": lista los TODO y FIXME del proyecto y abre el que elijas.
 * Devuelve el pendiente abierto, o undefined si no había nada que abrir.
 */
export async function mostrarIdeas(
	cambios: Partial<DependenciasIdeas> = {}
): Promise<Pendiente | undefined> {
	const deps = { ...REALES, ...cambios };

	if (!deps.hayProyecto()) {
		deps.avisar('Daily Push: abre una carpeta para buscar tareas pendientes (TODO y FIXME) en tu código.');
		return undefined;
	}

	let resultado: ResultadoBusqueda;
	try {
		resultado = await buscarPendientes(deps.origen);
	} catch (error) {
		console.error('Daily Push: no se pudo buscar TODO y FIXME', error);
		deps.avisar('Daily Push: no se pudo buscar tareas pendientes en tu proyecto.');
		return undefined;
	}

	if (resultado.pendientes.length === 0) {
		await ofrecerIdeasGenerales(deps);
		return undefined;
	}

	const titulo = resultado.incompleto
		? `Tareas pendientes (primeras ${resultado.pendientes.length})`
		: `Tareas pendientes (${resultado.pendientes.length})`;
	const elegido = await deps.elegir(resultado.pendientes.map(elementoDeSelector), titulo);
	if (!elegido) {
		return undefined;
	}
	await deps.abrir(elegido.pendiente);
	return elegido.pendiente;
}

// Dónde podría empezar un comentario con una tarea
const INICIOS = /(?:\/\/|\/\*|\*|#|<!--|--)(?=\s*(?:TODO|FIXME)\b)/g;

/**
 * Indica si lo que sigue a `antes` (el principio de una línea) queda dentro de una cadena
 * de texto, como en `const ejemplo = '// TODO: algo'`.
 */
function dentroDeCadena(antes: string): boolean {
	// Las líneas de un bloque /** */ o de un comentario con # ya son comentario desde el principio
	if (/^\s*(?:\*|#)/.test(antes)) {
		return false;
	}

	let comilla = '';
	for (let i = 0; i < antes.length; i++) {
		const letra = antes[i];
		if (comilla) {
			if (letra === '\\') {
				i++;
			} else if (letra === comilla) {
				comilla = '';
			}
		} else if (antes.startsWith('//', i) || antes.startsWith('/*', i)) {
			return false;
		} else if (letra === '"' || letra === '`') {
			comilla = letra;
		} else if (letra === "'" && !/\p{L}/u.test(antes[i - 1] ?? '')) {
			// Un apóstrofo pegado a una letra (don't) no abre una cadena
			comilla = letra;
		}
	}
	return comilla !== '';
}

/** La primera tarea de la línea que no esté dentro de una cadena de texto. */
function buscarEnLinea(linea: string): RegExpExecArray | undefined {
	for (const inicio of linea.matchAll(INICIOS)) {
		if (!dentroDeCadena(linea.slice(0, inicio.index))) {
			return PATRON.exec(linea.slice(inicio.index)) ?? undefined;
		}
	}
	return undefined;
}

/** Busca comentarios TODO y FIXME en el contenido de un archivo, uno como máximo por línea. */
export function extraerPendientes(contenido: string): PendienteEnTexto[] {
	const encontrados: PendienteEnTexto[] = [];

	contenido.split(/\r?\n/).forEach((linea, indice) => {
		const coincidencia = buscarEnLinea(linea);
		if (!coincidencia) {
			return;
		}
		const texto = coincidencia[2].replace(CIERRE, '').trim();
		encontrados.push({
			etiqueta: coincidencia[1] as EtiquetaPendiente,
			linea: indice + 1,
			texto: texto || SIN_DESCRIPCION,
		});
	});

	return encontrados;
}

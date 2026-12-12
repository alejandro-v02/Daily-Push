// Ideas para un commit real: TODOs del código y tareas pequeñas sugeridas.
// Esta parte lee los comentarios TODO y FIXME; las sugerencias generales llegan el día 16.
import * as vscode from 'vscode';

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

export interface DependenciasIdeas {
	origen: OrigenArchivos;
	hayProyecto: () => boolean;
	elegir: (elementos: ElementoSelector[], titulo: string) => Thenable<ElementoSelector | undefined>;
	abrir: (pendiente: Pendiente) => Thenable<unknown>;
	avisar: (mensaje: string) => unknown;
}

const REALES: DependenciasIdeas = {
	origen: origenDelProyecto,
	hayProyecto: () => (vscode.workspace.workspaceFolders?.length ?? 0) > 0,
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
		deps.avisar('Daily Push: no encontré comentarios TODO ni FIXME en tu proyecto.');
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

/** Busca comentarios TODO y FIXME en el contenido de un archivo, uno como máximo por línea. */
export function extraerPendientes(contenido: string): PendienteEnTexto[] {
	const encontrados: PendienteEnTexto[] = [];

	contenido.split(/\r?\n/).forEach((linea, indice) => {
		const coincidencia = PATRON.exec(linea);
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

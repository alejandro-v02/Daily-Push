import * as vscode from 'vscode';

// Estado del Git local, leído de la extensión Git que ya trae VS Code.
// Todo es local: no se envía nada a ningún sitio.

// Tipos mínimos de la API de la extensión `vscode.git` (VS Code no los publica como paquete)
export interface RamaGit {
	/** Nombre de la rama. No existe si HEAD está desacoplado (detached). */
	name?: string;
	/** Hash del último commit. No existe en un repositorio recién creado sin commits. */
	commit?: string;
	/** Commits locales que todavía no se han subido. Solo existe si la rama tiene `upstream`. */
	ahead?: number;
	/** Rama remota asociada. Una rama nueva todavía no publicada no la tiene. */
	upstream?: { name: string; remote: string };
}

export interface CambioGit {
	uri: { toString(): string };
}

export interface RepositorioGit {
	state: {
		HEAD?: RamaGit;
		/** Remotos configurados (origin...). Sin ninguno no hay dónde publicar. */
		remotes: unknown[];
		indexChanges: CambioGit[];
		workingTreeChanges: CambioGit[];
		mergeChanges: CambioGit[];
	};
	/** Pide a Git que actualice el estado del repositorio. */
	status?(): Promise<void>;
}

export interface ApiGit {
	repositories: RepositorioGit[];
	/** Durante el arranque de VS Code vale "uninitialized" mientras Git busca los repositorios. */
	state?: 'uninitialized' | 'initialized';
	onDidChangeState?: (escuchador: (estado: 'uninitialized' | 'initialized') => void) => { dispose(): void };
}

interface ExtensionGit {
	enabled?: boolean;
	getAPI(version: 1): ApiGit;
}

export interface EstadoGit {
	/** Commits locales sin subir, sumados de todos los repositorios abiertos. */
	sinPush: number;
	/** Archivos con cambios sin commitear (cada archivo cuenta una sola vez). */
	sinCommit: number;
	/** Ramas con commits que existen solo en tu computador porque nunca se publicaron. */
	ramasSinPublicar: string[];
}

export const SIN_PENDIENTES: EstadoGit = { sinPush: 0, sinCommit: 0, ramasSinPublicar: [] };

/** Suma lo pendiente de todos los repositorios abiertos. */
export function resumirEstado(api: ApiGit | undefined): EstadoGit {
	let sinPush = 0;
	let sinCommit = 0;
	const ramasSinPublicar: string[] = [];

	for (const repositorio of api?.repositories ?? []) {
		const { HEAD, remotes, indexChanges, workingTreeChanges, mergeChanges } = repositorio.state;
		sinPush += HEAD?.ahead ?? 0;

		// `ahead` no existe sin upstream: una rama nueva con commits pasaría desapercibida.
		// Solo cuenta si hay un remoto donde publicarla.
		if (HEAD?.name && HEAD.commit && !HEAD.upstream && remotes.length > 0) {
			ramasSinPublicar.push(HEAD.name);
		}

		// Un archivo en el área de preparación y también modificado de nuevo es un solo cambio
		const archivos = new Set(
			[...indexChanges, ...workingTreeChanges, ...mergeChanges].map((cambio) => cambio.uri.toString())
		);
		sinCommit += archivos.size;
	}

	return { sinPush, sinCommit, ramasSinPublicar };
}

/** Frases cortas de lo pendiente, como "2 commits sin push". Vacía si no hay nada. */
export function describirPendientes(estado: EstadoGit): string[] {
	const partes: string[] = [];
	if (estado.sinPush > 0) {
		partes.push(`${estado.sinPush} ${estado.sinPush === 1 ? 'commit' : 'commits'} sin push`);
	}
	const sinPublicar = estado.ramasSinPublicar;
	if (sinPublicar.length === 1) {
		partes.push(`la rama ${sinPublicar[0]} sin publicar`);
	} else if (sinPublicar.length > 1) {
		partes.push(`${sinPublicar.length} ramas sin publicar`);
	}
	if (estado.sinCommit > 0) {
		partes.push(`${estado.sinCommit} ${estado.sinCommit === 1 ? 'cambio' : 'cambios'} sin commitear`);
	}
	return partes;
}

const ESPERA_MAXIMA_GIT_MS = 5_000;

/** Espera a que termine `promesa`, pero nunca más de `ms`. */
function conLimite(promesa: Promise<unknown>, ms: number): Promise<void> {
	return new Promise((listo) => {
		const temporizador = setTimeout(listo, ms);
		promesa.then(
			() => {
				clearTimeout(temporizador);
				listo();
			},
			() => {
				clearTimeout(temporizador);
				listo();
			}
		);
	});
}

/**
 * Al abrir VS Code, Git tarda un momento en descubrir los repositorios y en leer su estado.
 * Sin esta espera, un aviso al arrancar creería que no tienes nada pendiente.
 */
export async function esperarGitListo(api: ApiGit, esperaMaximaMs = ESPERA_MAXIMA_GIT_MS): Promise<void> {
	if (api.state === 'uninitialized' && api.onDidChangeState) {
		const alEmpezar = api.onDidChangeState;
		await conLimite(
			new Promise<void>((listo) => {
				const suscripcion = alEmpezar((estado) => {
					if (estado === 'initialized') {
						suscripcion.dispose();
						listo();
					}
				});
			}),
			esperaMaximaMs
		);
	}

	// Un repositorio recién abierto puede no tener todavía su rama (HEAD) leída
	const sinLeer = api.repositories.filter((repositorio) => !repositorio.state.HEAD && repositorio.status);
	await conLimite(Promise.all(sinLeer.map((repositorio) => repositorio.status?.())), esperaMaximaMs);
}

/** Lee el estado de Git ahora mismo. Nunca lanza errores: si Git no responde, no hay pendientes. */
export async function leerEstadoGit(): Promise<EstadoGit> {
	try {
		const api = await obtenerApiGit();
		if (api) {
			await esperarGitListo(api);
		}
		return resumirEstado(api);
	} catch {
		return SIN_PENDIENTES;
	}
}

/** Devuelve la API de Git de VS Code, o `undefined` si la extensión no existe o está desactivada. */
export async function obtenerApiGit(): Promise<ApiGit | undefined> {
	const extension = vscode.extensions.getExtension<ExtensionGit>('vscode.git');
	if (!extension) {
		return undefined;
	}

	try {
		const git = extension.isActive ? extension.exports : await extension.activate();
		return git.enabled === false ? undefined : git.getAPI(1);
	} catch {
		// getAPI lanza un error si el usuario desactivó Git en VS Code
		return undefined;
	}
}

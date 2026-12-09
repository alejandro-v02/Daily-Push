import * as vscode from 'vscode';

// Estado del Git local, leído de la extensión Git que ya trae VS Code.
// Todo es local: no se envía nada a ningún sitio.

// Tipos mínimos de la API de la extensión `vscode.git` (VS Code no los publica como paquete)
export interface RamaGit {
	/** Commits locales que todavía no se han subido. Solo existe si la rama tiene `upstream`. */
	ahead?: number;
}

export interface CambioGit {
	uri: { toString(): string };
}

export interface RepositorioGit {
	state: {
		HEAD?: RamaGit;
		indexChanges: CambioGit[];
		workingTreeChanges: CambioGit[];
		mergeChanges: CambioGit[];
	};
}

export interface ApiGit {
	repositories: RepositorioGit[];
}

interface ExtensionGit {
	enabled?: boolean;
	getAPI(version: 1): ApiGit;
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

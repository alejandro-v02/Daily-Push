// Plantilla de README para proyectos que todavía no tienen uno.
import * as vscode from 'vscode';

/** Los README.md, readme.txt, README... de una lista de nombres de archivo de la carpeta. */
export function tieneReadme(nombres: string[]): boolean {
	return nombres.some((nombre) => /^readme(\.[a-z]+)?$/i.test(nombre));
}

/** Nombre legible a partir del de la carpeta: "mi-proyecto_v2" pasa a "mi proyecto v2". */
export function tituloDeProyecto(nombreCarpeta: string): string {
	const limpio = nombreCarpeta.replace(/[-_]+/g, ' ').trim();
	return limpio || 'Mi proyecto';
}

/** Un README básico en español, con los apartados que casi todos los proyectos necesitan. */
export function plantillaReadme(nombreCarpeta: string): string {
	return `# ${tituloDeProyecto(nombreCarpeta)}

Describe aquí, en una o dos frases, qué hace este proyecto y para quién es.

## Instalación

\`\`\`bash
# Pasos para dejar el proyecto listo para usar
\`\`\`

## Uso

Explica cómo se usa con un ejemplo corto.

## Contribuir

1. Haz un fork del repositorio.
2. Crea una rama para tu cambio.
3. Haz un commit con un mensaje claro y abre un pull request.

## Licencia

Indica aquí la licencia del proyecto.
`;
}

export type ResultadoReadme = 'creado' | 'ya-existe' | 'sin-carpeta' | 'error';

export interface DependenciasReadme {
	/** La primera carpeta abierta, o undefined si no hay ninguna */
	carpeta: () => vscode.Uri | undefined;
	nombresEn: (carpeta: vscode.Uri) => Thenable<string[]>;
	escribir: (archivo: vscode.Uri, texto: string) => Thenable<unknown>;
	abrir: (archivo: vscode.Uri) => Thenable<unknown>;
}

const REALES: DependenciasReadme = {
	carpeta: () => vscode.workspace.workspaceFolders?.[0]?.uri,
	nombresEn: async (carpeta) => (await vscode.workspace.fs.readDirectory(carpeta)).map(([nombre]) => nombre),
	escribir: (archivo, texto) => vscode.workspace.fs.writeFile(archivo, new TextEncoder().encode(texto)),
	abrir: async (archivo) => {
		const documento = await vscode.workspace.openTextDocument(archivo);
		await vscode.window.showTextDocument(documento);
	},
};

/**
 * Crea un README.md con la plantilla en la primera carpeta abierta y lo abre.
 * Nunca sobrescribe: si ya hay un README, solo lo abre.
 */
export async function crearReadme(cambios: Partial<DependenciasReadme> = {}): Promise<ResultadoReadme> {
	const deps = { ...REALES, ...cambios };
	const carpeta = deps.carpeta();
	if (!carpeta) {
		return 'sin-carpeta';
	}

	try {
		const nombres = await deps.nombresEn(carpeta);
		const existente = nombres.find((nombre) => tieneReadme([nombre]));
		if (existente) {
			await deps.abrir(vscode.Uri.joinPath(carpeta, existente));
			return 'ya-existe';
		}

		const archivo = vscode.Uri.joinPath(carpeta, 'README.md');
		const nombreCarpeta = carpeta.path.split('/').filter(Boolean).pop() ?? '';
		await deps.escribir(archivo, plantillaReadme(nombreCarpeta));
		await deps.abrir(archivo);
		return 'creado';
	} catch (error) {
		console.error('Daily Push: no se pudo crear el README', error);
		return 'error';
	}
}

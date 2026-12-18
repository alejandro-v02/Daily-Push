import { execFile } from 'child_process';
import { mkdir, appendFile } from 'fs/promises';
import * as path from 'path';
import type { Memoria } from './avisos';
import { fechaLocal, horaCorta, yaPaso } from './tiempo';

// Commit de rescate: si a la hora elegida sigues sin contribuciones y tienes racha, Daily Push
// hace UN commit en el repositorio que tú le autorizaste y lo sube a la rama main.
// Solo existe si lo activas, usa la hora real y nunca toca nada más que un archivo propio.

export const ARCHIVO_RESCATE = '.daily-push/rescate.txt';
export const RAMA_RESCATE = 'main';

/** Ejecuta `git` con estos argumentos en esa carpeta y devuelve su salida. Falla si git falla. */
export type EjecutarGit = (argumentos: string[], carpeta: string) => Promise<string>;

/** Git real. Sin shell: los argumentos nunca se interpretan como comandos. */
export const ejecutarGitReal: EjecutarGit = (argumentos, carpeta) =>
	new Promise((resolver, rechazar) => {
		execFile('git', argumentos, { cwd: carpeta, timeout: 30_000, windowsHide: true }, (error, salida, errores) => {
			if (error) {
				rechazar(new Error((errores || error.message).trim()));
			} else {
				resolver(salida.trim());
			}
		});
	});

export interface SituacionRescate {
	/** Repositorio autorizado; sin él el rescate está desactivado */
	repositorio?: string;
	hoy: number;
	racha: number;
	ahora: Date;
	horaRescate: string;
	/** Día ("2026-12-16") del último intento: solo se intenta una vez al día */
	ultimoIntento?: string;
}

/** Toca rescatar si está activado, hoy sigues en 0, tienes una racha que proteger y ya es la hora. */
export function debeRescatar(s: SituacionRescate): boolean {
	return (
		Boolean(s.repositorio) &&
		s.hoy === 0 &&
		s.racha > 0 &&
		yaPaso(s.horaRescate, s.ahora) &&
		s.ultimoIntento !== fechaLocal(s.ahora)
	);
}

export type ResultadoValidacion = { ok: true } | { ok: false; motivo: string };

/** Comprueba que la carpeta sirve para el rescate, sin cambiar nada en ella. */
export async function validarRepositorio(
	repositorio: string,
	git: EjecutarGit = ejecutarGitReal
): Promise<ResultadoValidacion> {
	try {
		await git(['rev-parse', '--is-inside-work-tree'], repositorio);
	} catch {
		return { ok: false, motivo: 'La carpeta no es un repositorio de Git.' };
	}
	const rama = await git(['rev-parse', '--abbrev-ref', 'HEAD'], repositorio).catch(() => '');
	if (rama !== RAMA_RESCATE) {
		return { ok: false, motivo: `El repositorio debe estar en la rama ${RAMA_RESCATE} (ahora: ${rama || 'ninguna'}).` };
	}
	const origen = await git(['remote', 'get-url', 'origin'], repositorio).catch(() => '');
	if (!origen) {
		return { ok: false, motivo: 'El repositorio no tiene un remoto "origin" al que subir el commit.' };
	}
	const correo = await git(['config', 'user.email'], repositorio).catch(() => '');
	if (!correo) {
		return { ok: false, motivo: 'Git no tiene un correo configurado (user.email): GitHub no contaría el commit.' };
	}
	return { ok: true };
}

export type ResultadoRescate =
	| { tipo: 'ok' }
	/** El commit se hizo en tu equipo pero no se pudo subir: súbelo tú cuando tengas conexión */
	| { tipo: 'no-subido'; mensaje: string }
	| { tipo: 'omitido'; motivo: string }
	| { tipo: 'error'; mensaje: string };

/** Cuántos commits hay en un rango como "origin/main..HEAD"; `undefined` si no se puede saber. */
async function contarCommits(git: EjecutarGit, repositorio: string, rango: string): Promise<number | undefined> {
	const salida = await git(['rev-list', '--count', rango], repositorio).catch(() => '');
	return salida === '' ? undefined : Number(salida);
}

export interface DependenciasRescate {
	git: EjecutarGit;
	/** Agrega una línea a un archivo, creando la carpeta si hace falta */
	agregarLinea: (archivo: string, linea: string) => Promise<void>;
}

const REALES: DependenciasRescate = {
	git: ejecutarGitReal,
	agregarLinea: async (archivo, linea) => {
		await mkdir(path.dirname(archivo), { recursive: true });
		await appendFile(archivo, linea, 'utf8');
	},
};

/**
 * Hace el commit de rescate: agrega una línea a `.daily-push/rescate.txt`, hace commit
 * SOLO de ese archivo (aunque tengas otros cambios preparados) y sube main. Nunca fuerza nada.
 */
export async function ejecutarRescate(
	repositorio: string,
	ahora: Date = new Date(),
	cambios: Partial<DependenciasRescate> = {}
): Promise<ResultadoRescate> {
	const { git, agregarLinea } = { ...REALES, ...cambios };

	const validacion = await validarRepositorio(repositorio, git);
	if (!validacion.ok) {
		return { tipo: 'omitido', motivo: validacion.motivo };
	}

	// `push` sube la rama entera: con commits tuyos sin publicar, se irían junto al de rescate.
	// Se trae antes lo último del remoto; sin conexión se compara con lo último que se conocía.
	await git(['fetch', 'origin', RAMA_RESCATE], repositorio).catch(() => '');
	const sinSubir = await contarCommits(git, repositorio, `origin/${RAMA_RESCATE}..HEAD`);
	if (sinSubir === undefined) {
		return { tipo: 'omitido', motivo: `La rama ${RAMA_RESCATE} nunca se ha subido: publícala tú primero.` };
	}
	if (sinSubir > 0) {
		return {
			tipo: 'omitido',
			motivo: 'Tienes commits sin push en ese repositorio. Súbelos tú: ya cuentan para tu racha y no se publican sin tu permiso.',
		};
	}

	// Si el remoto va por delante, el push sería rechazado y quedaría un commit suelto en tu equipo
	const sinTraer = await contarCommits(git, repositorio, `HEAD..origin/${RAMA_RESCATE}`);
	if (sinTraer) {
		return {
			tipo: 'omitido',
			motivo: `La rama ${RAMA_RESCATE} de ese repositorio está atrasada respecto a GitHub. Haz pull para que el rescate pueda actuar.`,
		};
	}

	const fecha = fechaLocal(ahora);
	const mensaje = `chore: commit automático de Daily Push (${fecha})`;
	try {
		await agregarLinea(
			path.join(repositorio, ...ARCHIVO_RESCATE.split('/')),
			`${fecha} ${horaCorta(ahora)} commit automático de Daily Push\n`
		);
		await git(['add', '--', ARCHIVO_RESCATE], repositorio);
		await git(['commit', '-m', mensaje, '--only', '--', ARCHIVO_RESCATE], repositorio);
	} catch (error) {
		return { tipo: 'error', mensaje: error instanceof Error ? error.message : String(error) };
	}

	try {
		await git(['push', 'origin', RAMA_RESCATE], repositorio);
	} catch (error) {
		return { tipo: 'no-subido', mensaje: error instanceof Error ? error.message : String(error) };
	}
	return { tipo: 'ok' };
}

const CLAVE_RESCATE = 'dailyPush.rescate';

interface GuardadoRescate {
	/** El repositorio que autorizaste; si no hay, el rescate está desactivado */
	repositorio?: string;
	ultimoIntento?: string;
}

export function leerRescate(memoria: Memoria): GuardadoRescate {
	return memoria.get<GuardadoRescate>(CLAVE_RESCATE) ?? {};
}

/** Autoriza un repositorio (o desactiva el rescate si es `undefined`). */
export async function guardarRepositorio(memoria: Memoria, repositorio: string | undefined): Promise<void> {
	await memoria.update(CLAVE_RESCATE, { ...leerRescate(memoria), repositorio });
}

/** Frase para el usuario sobre si el rescate está activado, y dónde. */
export function describirRescate(memoria: Memoria, horaRescate: string): string {
	const { repositorio } = leerRescate(memoria);
	return repositorio
		? `Commit de rescate activado a las ${horaRescate} en ${repositorio}.`
		: 'Commit de rescate desactivado.';
}

export interface EntradaEvaluacion {
	memoria: Memoria;
	racha: number;
	hoy: number;
	horaRescate: string;
	ahora?: Date;
	rescatar?: (repositorio: string, ahora: Date) => Promise<ResultadoRescate>;
}

/**
 * Se llama en cada revisión. Si toca, hace el rescate; si no, devuelve `undefined`.
 * Se anota el intento ANTES de actuar: aunque algo falle, no se repite en el mismo día
 * (así nunca salen dos commits).
 */
export async function evaluarRescate(entrada: EntradaEvaluacion): Promise<ResultadoRescate | undefined> {
	const ahora = entrada.ahora ?? new Date();
	const guardado = leerRescate(entrada.memoria);
	const toca = debeRescatar({
		repositorio: guardado.repositorio,
		hoy: entrada.hoy,
		racha: entrada.racha,
		ahora,
		horaRescate: entrada.horaRescate,
		ultimoIntento: guardado.ultimoIntento,
	});
	if (!toca || !guardado.repositorio) {
		return undefined;
	}
	await entrada.memoria.update(CLAVE_RESCATE, { ...guardado, ultimoIntento: fechaLocal(ahora) });
	return (entrada.rescatar ?? ((repo, fecha) => ejecutarRescate(repo, fecha)))(guardado.repositorio, ahora);
}

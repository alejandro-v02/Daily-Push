import * as vscode from 'vscode';

// Conexión con GitHub: sesión de VS Code y consultas a la API GraphQL.
// El token lo guarda y lo entrega VS Code: esta extensión nunca lo escribe en disco.

/** Permiso mínimo: solo leer el perfil y el calendario de contribuciones. */
export const PERMISOS_GITHUB = ['read:user'];

/**
 * Abre el login de GitHub si hace falta y devuelve la sesión.
 * Con `renovar` pide una sesión nueva aunque haya una guardada: hace falta cuando venció.
 */
export function iniciarSesion(renovar = false): Thenable<vscode.AuthenticationSession> {
	// Dos llamadas separadas: así el tipo sabe que las dos siempre devuelven una sesión
	return renovar
		? vscode.authentication.getSession('github', PERMISOS_GITHUB, { forceNewSession: true })
		: vscode.authentication.getSession('github', PERMISOS_GITHUB, { createIfNone: true });
}

/** Recupera la sesión existente sin mostrar ninguna ventana. Devuelve `undefined` si no hay. */
export function recuperarSesion(): Thenable<vscode.AuthenticationSession | undefined> {
	return vscode.authentication.getSession('github', PERMISOS_GITHUB, { silent: true });
}

/** Pide el calendario de contribuciones del último año del usuario con sesión iniciada. */
export const CONSULTA_CALENDARIO = `
query {
  viewer {
    contributionsCollection {
      contributionCalendar {
        weeks {
          contributionDays {
            date
            contributionCount
          }
        }
      }
    }
  }
}`;

// Forma de la respuesta de GitHub (los nombres de los campos son los de su API)
export interface DiaDeApi {
	date: string;
	contributionCount: number;
}

export interface SemanaDeApi {
	contributionDays: DiaDeApi[];
}

export interface RespuestaCalendario {
	data?: {
		viewer: {
			contributionsCollection: {
				contributionCalendar: {
					weeks: SemanaDeApi[];
				};
			};
		};
	};
	errors?: { message: string }[];
}

/** Un día del calendario: fecha local "2026-11-30" y número de contribuciones. */
export interface Dia {
	fecha: string;
	cantidad: number;
}

/** Junta las semanas de GitHub en una sola lista de días, de la fecha más antigua a la más reciente. */
export function aplanarDias(semanas: SemanaDeApi[]): Dia[] {
	return semanas
		.flatMap((semana) => semana.contributionDays)
		.map((dia) => ({ fecha: dia.date, cantidad: dia.contributionCount }))
		.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** Error al hablar con GitHub. `estado` es el código HTTP cuando la respuesta llegó (401 = sesión vencida). */
export class ErrorGitHub extends Error {
	readonly estado?: number;

	constructor(mensaje: string, estado?: number) {
		super(mensaje);
		this.name = 'ErrorGitHub';
		this.estado = estado;
	}
}

/** Explica en palabras un estado HTTP que no es de éxito. */
export function mensajeDeEstado(estado: number): string {
	if (estado === 401) {
		return 'La sesión de GitHub venció. Vuelve a conectar.';
	}
	// GitHub usa 403 y 429 cuando se le pregunta demasiado seguido
	if (estado === 403 || estado === 429) {
		return `GitHub rechazó la consulta por ahora (estado ${estado}), casi siempre por su límite de uso. Se reintentará en la próxima revisión.`;
	}
	if (estado >= 500) {
		return `GitHub tiene problemas en este momento (estado ${estado}). Se reintentará en la próxima revisión.`;
	}
	return `GitHub respondió con el estado ${estado}.`;
}

const URL_GRAPHQL = 'https://api.github.com/graphql';
// Si GitHub no contesta en este tiempo, la consulta se cancela y se trata como falta de conexión
const ESPERA_MAXIMA_MS = 15_000;

/** Consulta el calendario de contribuciones. El token solo viaja a api.github.com. */
export async function obtenerCalendario(token: string): Promise<SemanaDeApi[]> {
	let respuesta: Response;
	try {
		respuesta = await fetch(URL_GRAPHQL, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json',
				'User-Agent': 'daily-push-vscode',
			},
			body: JSON.stringify({ query: CONSULTA_CALENDARIO }),
			signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
		});
	} catch {
		throw new ErrorGitHub('No se pudo conectar con GitHub. Revisa tu conexión a internet.');
	}

	if (!respuesta.ok) {
		throw new ErrorGitHub(mensajeDeEstado(respuesta.status), respuesta.status);
	}

	let cuerpo: RespuestaCalendario;
	try {
		cuerpo = (await respuesta.json()) as RespuestaCalendario;
	} catch {
		throw new ErrorGitHub('GitHub devolvió una respuesta que no se pudo leer.', respuesta.status);
	}

	// GitHub puede responder 200 y aun así informar errores de la consulta en `errors`
	if (cuerpo.errors?.length) {
		throw new ErrorGitHub(`GitHub informó un error: ${cuerpo.errors.map((e) => e.message).join('; ')}`);
	}
	if (!cuerpo.data) {
		throw new ErrorGitHub('GitHub devolvió una respuesta sin datos.');
	}

	return cuerpo.data.viewer.contributionsCollection.contributionCalendar.weeks;
}

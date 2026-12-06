import * as vscode from 'vscode';

// Conexión con GitHub: sesión de VS Code y consultas a la API GraphQL.
// El token lo guarda y lo entrega VS Code: esta extensión nunca lo escribe en disco.

/** Permiso mínimo: solo leer el perfil y el calendario de contribuciones. */
export const PERMISOS_GITHUB = ['read:user'];

/** Abre el login de GitHub si hace falta y devuelve la sesión. */
export function iniciarSesion(): Thenable<vscode.AuthenticationSession> {
	return vscode.authentication.getSession('github', PERMISOS_GITHUB, { createIfNone: true });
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

const URL_GRAPHQL = 'https://api.github.com/graphql';

/** Consulta el calendario de contribuciones. El token solo viaja a api.github.com. */
export async function obtenerCalendario(token: string): Promise<SemanaDeApi[]> {
	const respuesta = await fetch(URL_GRAPHQL, {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${token}`,
			'Content-Type': 'application/json',
			'User-Agent': 'daily-push-vscode',
		},
		body: JSON.stringify({ query: CONSULTA_CALENDARIO }),
	});

	const cuerpo = (await respuesta.json()) as RespuestaCalendario;
	return cuerpo.data?.viewer.contributionsCollection.contributionCalendar.weeks ?? [];
}

import * as vscode from 'vscode';
import { actualizarBarra, mostrarConectar, mostrarSinConexion, mostrarSinDatos } from './barraEstado';
import { aplanarDias, obtenerCalendario, recuperarSesion, SemanaDeApi } from './github';
import { calcularRacha, contribucionesHoy, mapaDeDias } from './racha';

export type ResultadoRevision =
	| { tipo: 'sin-sesion' }
	| { tipo: 'ok'; racha: number; hoy: number }
	| { tipo: 'error'; mensaje: string };

/** Lo que `revisar` necesita del exterior; las pruebas lo reemplazan por versiones simuladas. */
export interface Dependencias {
	recuperarSesion: () => Thenable<{ accessToken: string } | undefined>;
	obtenerCalendario: (token: string) => Promise<SemanaDeApi[]>;
}

const REALES: Dependencias = { recuperarSesion, obtenerCalendario };

// Número de la última revisión empezada en cada barra
const turnos = new WeakMap<vscode.StatusBarItem, number>();

/**
 * Obtiene la sesión, consulta GitHub y actualiza la barra. No muestra mensajes:
 * quien la llama decide qué decirle al usuario. Nunca lanza errores.
 *
 * Si mientras tanto empieza otra revisión (un clic, el temporizador o un cambio
 * de sesión), la antigua ya no toca la barra.
 */
export async function revisar(
	barra: vscode.StatusBarItem,
	dependencias: Dependencias = REALES
): Promise<ResultadoRevision> {
	const turno = (turnos.get(barra) ?? 0) + 1;
	turnos.set(barra, turno);
	const vigente = () => turnos.get(barra) === turno;

	try {
		const sesion = await dependencias.recuperarSesion();
		if (!sesion) {
			if (vigente()) {
				mostrarConectar(barra);
			}
			return { tipo: 'sin-sesion' };
		}
		if (vigente() && barra.command === 'dailyPush.conectar') {
			mostrarSinDatos(barra);
		}

		const mapa = mapaDeDias(aplanarDias(await dependencias.obtenerCalendario(sesion.accessToken)));
		const racha = calcularRacha(mapa);
		const hoy = contribucionesHoy(mapa);
		if (vigente()) {
			actualizarBarra(barra, racha, hoy);
		}
		return { tipo: 'ok', racha, hoy };
	} catch (error) {
		const mensaje = error instanceof Error ? error.message : String(error);
		console.error('Daily Push:', mensaje);
		if (vigente()) {
			mostrarSinConexion(barra, mensaje);
		}
		return { tipo: 'error', mensaje };
	}
}

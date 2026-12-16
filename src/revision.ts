import * as vscode from 'vscode';
import {
	actualizarBarra,
	mostrarConectar,
	mostrarReconectar,
	mostrarSinConexion,
	mostrarSinDatos,
} from './barraEstado';
import { EstadoGit, leerEstadoGit } from './git';
import { aplanarDias, ErrorGitHub, obtenerCalendario, recuperarSesion, SemanaDeApi } from './github';
import { leerConfiguracion } from './configuracion';
import { calcularRacha, contribucionesHoy, mapaDeDias, rachaEnRiesgo } from './racha';

export type ResultadoRevision =
	| { tipo: 'sin-sesion' }
	/** `vigente` es falso si mientras tanto empezó otra revisión más reciente: sus datos ya son viejos. */
	| { tipo: 'ok'; racha: number; hoy: number; git: EstadoGit; vigente: boolean }
	| { tipo: 'error'; mensaje: string };

/** Lo que `revisar` necesita del exterior; las pruebas lo reemplazan por versiones simuladas. */
export interface Dependencias {
	recuperarSesion: () => Thenable<{ accessToken: string } | undefined>;
	obtenerCalendario: (token: string) => Promise<SemanaDeApi[]>;
	leerEstadoGit: () => Promise<EstadoGit>;
	ahora: () => Date;
	horaRecordatorio: () => string;
	metaDiaria: () => number;
}

const REALES: Dependencias = {
	recuperarSesion,
	obtenerCalendario,
	leerEstadoGit,
	ahora: () => new Date(),
	horaRecordatorio: () => leerConfiguracion().horaRecordatorio,
	metaDiaria: () => leerConfiguracion().metaDiaria,
};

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
	cambios: Partial<Dependencias> = {}
): Promise<ResultadoRevision> {
	const dependencias = { ...REALES, ...cambios };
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
		const git = await dependencias.leerEstadoGit();
		const esVigente = vigente();
		if (esVigente) {
			const ahora = dependencias.ahora();
			actualizarBarra(barra, racha, hoy, git, {
				enRiesgo: rachaEnRiesgo(racha, hoy, dependencias.horaRecordatorio(), ahora),
				actualizadoA: ahora,
				meta: dependencias.metaDiaria(),
			});
		}
		return { tipo: 'ok', racha, hoy, git, vigente: esVigente };
	} catch (error) {
		const mensaje = error instanceof Error ? error.message : String(error);
		console.error('Daily Push:', mensaje);
		if (vigente()) {
			const sesionVencida = error instanceof ErrorGitHub && error.estado === 401;
			(sesionVencida ? mostrarReconectar : mostrarSinConexion)(barra, mensaje);
		}
		return { tipo: 'error', mensaje };
	}
}

import * as vscode from 'vscode';
import { META_POR_DEFECTO, normalizarMeta } from './meta';
import { parsearHora } from './tiempo';

export interface Configuracion {
	horaRecordatorio: string;
	horaUltimoAviso: string;
	intervaloMinutos: number;
	/** Contribuciones reales que quieres hacer cada día, de 1 a 10 */
	metaDiaria: number;
	/** Hora desde la que el commit de rescate actúa, si lo activaste */
	horaRescate: string;
}

export const POR_DEFECTO: Readonly<Configuracion> = {
	horaRecordatorio: '20:00',
	horaUltimoAviso: '21:30',
	intervaloMinutos: 10,
	metaDiaria: META_POR_DEFECTO,
	horaRescate: '21:00',
};

function horaValida(valor: unknown, porDefecto: string): string {
	return typeof valor === 'string' && parsearHora(valor) ? valor : porDefecto;
}

function minutosValidos(valor: unknown, porDefecto: number): number {
	return typeof valor === 'number' && Number.isFinite(valor) && valor >= 1 ? valor : porDefecto;
}

/**
 * Lee las opciones `dailyPush.*` que el usuario tiene en este momento.
 * Si alguna está mal escrita en settings.json, usa su valor por defecto.
 * Si las dos horas están al revés se intercambian: el primer aviso es siempre el más temprano.
 */
export function leerConfiguracion(): Configuracion {
	const config = vscode.workspace.getConfiguration('dailyPush');

	// Con el formato HH:MM, ordenar como texto es ordenar por hora
	const [horaRecordatorio, horaUltimoAviso] = [
		horaValida(config.get('horaRecordatorio'), POR_DEFECTO.horaRecordatorio),
		horaValida(config.get('horaUltimoAviso'), POR_DEFECTO.horaUltimoAviso),
	].sort();

	return {
		horaRecordatorio,
		horaUltimoAviso,
		intervaloMinutos: minutosValidos(config.get('intervaloMinutos'), POR_DEFECTO.intervaloMinutos),
		metaDiaria: normalizarMeta(config.get('metaDiaria')),
		horaRescate: horaValida(config.get('horaRescate'), POR_DEFECTO.horaRescate),
	};
}

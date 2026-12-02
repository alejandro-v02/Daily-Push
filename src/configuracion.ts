import * as vscode from 'vscode';

export interface Configuracion {
	horaRecordatorio: string;
	horaUltimoAviso: string;
	intervaloMinutos: number;
}

export const POR_DEFECTO: Readonly<Configuracion> = {
	horaRecordatorio: '20:00',
	horaUltimoAviso: '21:30',
	intervaloMinutos: 10,
};

const FORMATO_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

function horaValida(valor: unknown, porDefecto: string): string {
	return typeof valor === 'string' && FORMATO_HORA.test(valor) ? valor : porDefecto;
}

function minutosValidos(valor: unknown, porDefecto: number): number {
	return typeof valor === 'number' && Number.isFinite(valor) && valor >= 1 ? valor : porDefecto;
}

/**
 * Lee las opciones `dailyPush.*` que el usuario tiene en este momento.
 * Si alguna está mal escrita en settings.json, usa su valor por defecto.
 */
export function leerConfiguracion(): Configuracion {
	const config = vscode.workspace.getConfiguration('dailyPush');

	return {
		horaRecordatorio: horaValida(config.get('horaRecordatorio'), POR_DEFECTO.horaRecordatorio),
		horaUltimoAviso: horaValida(config.get('horaUltimoAviso'), POR_DEFECTO.horaUltimoAviso),
		intervaloMinutos: minutosValidos(config.get('intervaloMinutos'), POR_DEFECTO.intervaloMinutos),
	};
}

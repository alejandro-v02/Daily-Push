import * as vscode from 'vscode';

export interface Configuracion {
	horaRecordatorio: string;
	horaUltimoAviso: string;
	intervaloMinutos: number;
}

/** Lee las opciones `dailyPush.*` que el usuario tiene en este momento. */
export function leerConfiguracion(): Configuracion {
	const config = vscode.workspace.getConfiguration('dailyPush');

	return {
		horaRecordatorio: config.get<string>('horaRecordatorio', '20:00'),
		horaUltimoAviso: config.get<string>('horaUltimoAviso', '21:30'),
		intervaloMinutos: config.get<number>('intervaloMinutos', 10),
	};
}

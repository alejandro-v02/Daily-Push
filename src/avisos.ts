import * as vscode from 'vscode';
import { fechaLocal, yaPaso } from './tiempo';

// Recordatorios de la noche cuando todavía no hay contribuciones.

export type TipoAviso = 'primero';

export interface Situacion {
	hoy: number;
	horaRecordatorio: string;
	ahora: Date;
}

/** Clave como "2026-12-11:primero": la fecha hace que cada día empiece de cero. */
export function claveAviso(tipo: TipoAviso, ahora: Date): string {
	return `${fechaLocal(ahora)}:${tipo}`;
}

/** Qué aviso toca mostrar ahora, o `undefined` si no toca ninguno. */
export function avisoPendiente(situacion: Situacion, mostrados: ReadonlySet<string>): TipoAviso | undefined {
	const { hoy, horaRecordatorio, ahora } = situacion;
	if (hoy > 0 || !yaPaso(horaRecordatorio, ahora)) {
		return undefined;
	}
	return mostrados.has(claveAviso('primero', ahora)) ? undefined : 'primero';
}

const IDEAS = 'Ideas para un commit';

/** Lo que `Avisos` necesita del exterior; las pruebas lo reemplazan. */
export interface OpcionesAvisos {
	preguntar?: (mensaje: string, ...botones: string[]) => Thenable<string | undefined>;
	reloj?: () => Date;
}

/** Muestra los recordatorios y recuerda cuáles ya salieron para no repetirlos. */
export class Avisos {
	private readonly mostrados = new Set<string>();
	private readonly preguntar: NonNullable<OpcionesAvisos['preguntar']>;
	private readonly reloj: () => Date;

	constructor(opciones: OpcionesAvisos = {}) {
		this.preguntar =
			opciones.preguntar ?? ((mensaje, ...botones) => vscode.window.showWarningMessage(mensaje, ...botones));
		this.reloj = opciones.reloj ?? (() => new Date());
	}

	/** Muestra el aviso que corresponda. No espera la respuesta del usuario. */
	evaluar(hoy: number, config: { horaRecordatorio: string }): void {
		const ahora = this.reloj();
		const tipo = avisoPendiente({ hoy, horaRecordatorio: config.horaRecordatorio, ahora }, this.mostrados);
		if (!tipo) {
			return;
		}
		this.mostrados.add(claveAviso(tipo, ahora));

		this.preguntar(
			'Daily Push: hoy todavía no tienes contribuciones en GitHub. ¿Hacemos un commit real?',
			IDEAS
		).then((opcion) => {
			if (opcion === IDEAS) {
				// El selector de ideas llega en los días 15 y 16
				vscode.window.showInformationMessage(
					'Daily Push: prueba mejorar el README, documentar una función o escribir un test pequeño.'
				);
			}
		});
	}
}

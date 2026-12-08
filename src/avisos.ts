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
const POSPONER = 'Posponer 30 min';
const ESPERA_AL_POSPONER_MS = 30 * 60_000;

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
	/** Mientras no llegue este momento no se avisa nada. */
	private pospuestoHasta = 0;

	constructor(opciones: OpcionesAvisos = {}) {
		this.preguntar =
			opciones.preguntar ?? ((mensaje, ...botones) => vscode.window.showWarningMessage(mensaje, ...botones));
		this.reloj = opciones.reloj ?? (() => new Date());
	}

	/** Muestra el aviso que corresponda. No espera la respuesta del usuario. */
	evaluar(hoy: number, config: { horaRecordatorio: string }): void {
		const ahora = this.reloj();
		if (ahora.getTime() < this.pospuestoHasta) {
			return;
		}
		const tipo = avisoPendiente({ hoy, horaRecordatorio: config.horaRecordatorio, ahora }, this.mostrados);
		if (!tipo) {
			return;
		}
		const clave = claveAviso(tipo, ahora);
		this.mostrados.add(clave);

		this.preguntar(
			'Daily Push: hoy todavía no tienes contribuciones en GitHub. ¿Hacemos un commit real?',
			IDEAS,
			POSPONER
		).then((opcion) => {
			if (opcion === POSPONER) {
				// Cuenta desde que respondes, y el aviso vuelve a quedar pendiente
				this.pospuestoHasta = this.reloj().getTime() + ESPERA_AL_POSPONER_MS;
				this.mostrados.delete(clave);
			} else if (opcion === IDEAS) {
				// El selector de ideas llega en los días 15 y 16
				vscode.window.showInformationMessage(
					'Daily Push: prueba mejorar el README, documentar una función o escribir un test pequeño.'
				);
			}
		});
	}
}

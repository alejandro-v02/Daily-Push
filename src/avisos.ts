import * as vscode from 'vscode';
import { diasEnTexto } from './barraEstado';
import { fechaLocal, yaPaso } from './tiempo';

// Recordatorios de la noche cuando todavía no hay contribuciones.

export type TipoAviso = 'primero' | 'ultimo';

export interface Horas {
	horaRecordatorio: string;
	horaUltimoAviso: string;
}

export interface Situacion extends Horas {
	hoy: number;
	ahora: Date;
}

/** Clave como "2026-12-11:primero": la fecha hace que cada día empiece de cero. */
export function claveAviso(tipo: TipoAviso, ahora: Date): string {
	return `${fechaLocal(ahora)}:${tipo}`;
}

/** Qué aviso toca mostrar ahora, o `undefined` si no toca ninguno. */
export function avisoPendiente(situacion: Situacion, mostrados: ReadonlySet<string>): TipoAviso | undefined {
	const { hoy, horaRecordatorio, horaUltimoAviso, ahora } = situacion;
	if (hoy > 0) {
		return undefined;
	}

	// Si ya pasaron las dos horas (por ejemplo al abrir VS Code tarde) solo sale el último
	let tipo: TipoAviso;
	if (yaPaso(horaUltimoAviso, ahora)) {
		tipo = 'ultimo';
	} else if (yaPaso(horaRecordatorio, ahora)) {
		tipo = 'primero';
	} else {
		return undefined;
	}
	return mostrados.has(claveAviso(tipo, ahora)) ? undefined : tipo;
}

/** Texto del aviso; el último es más directo y dice lo que está en juego. */
export function mensajeAviso(tipo: TipoAviso, racha: number): string {
	if (tipo === 'primero') {
		return 'Daily Push: hoy todavía no tienes contribuciones en GitHub. ¿Hacemos un commit real?';
	}
	return racha > 0
		? `Daily Push: último aviso. Si no haces un commit hoy, pierdes tu racha de ${diasEnTexto(racha)}.`
		: 'Daily Push: último aviso. El día se acaba y sigues sin contribuciones.';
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
	evaluar({ racha, hoy }: { racha: number; hoy: number }, config: Horas): void {
		const ahora = this.reloj();
		if (ahora.getTime() < this.pospuestoHasta) {
			return;
		}
		const { horaRecordatorio, horaUltimoAviso } = config;
		const tipo = avisoPendiente({ hoy, horaRecordatorio, horaUltimoAviso, ahora }, this.mostrados);
		if (!tipo) {
			return;
		}
		const clave = claveAviso(tipo, ahora);
		this.mostrados.add(clave);

		this.preguntar(mensajeAviso(tipo, racha), IDEAS, POSPONER).then((opcion) => {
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

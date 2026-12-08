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

import type { Dia } from './github';
import { fechaLocal, yaPaso } from './tiempo';

// Cálculo de la racha a partir del calendario de contribuciones.

/** Convierte la lista de días en un mapa de fecha ("2026-11-30") a cantidad de contribuciones. */
export function mapaDeDias(dias: Dia[]): Map<string, number> {
	return new Map(dias.map((dia) => [dia.fecha, dia.cantidad]));
}

/** Contribuciones de la fecha local de hoy (0 si el calendario aún no la trae). */
export function contribucionesHoy(mapa: Map<string, number>, ahora: Date = new Date()): number {
	return mapa.get(fechaLocal(ahora)) ?? 0;
}

/**
 * Días seguidos con al menos una contribución, contando hacia atrás desde hoy.
 * Si hoy va en 0 se empieza a contar desde ayer: el día todavía no está perdido.
 */
export function calcularRacha(mapa: Map<string, number>, ahora: Date = new Date()): number {
	// Mediodía para que restar días no se descuadre con los cambios de horario
	const dia = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), 12);
	const tieneContribuciones = () => (mapa.get(fechaLocal(dia)) ?? 0) > 0;

	if (!tieneContribuciones()) {
		dia.setDate(dia.getDate() - 1);
	}

	let racha = 0;
	while (tieneContribuciones()) {
		racha++;
		dia.setDate(dia.getDate() - 1);
	}
	return racha;
}

/**
 * La racha está en riesgo si ya tienes días acumulados, hoy sigues en 0
 * y ya pasó la hora del primer recordatorio.
 */
export function rachaEnRiesgo(racha: number, hoy: number, horaRecordatorio: string, ahora: Date = new Date()): boolean {
	return racha > 0 && hoy === 0 && yaPaso(horaRecordatorio, ahora);
}

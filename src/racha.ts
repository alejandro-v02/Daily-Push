import type { Dia } from './github';
import { fechaLocal } from './tiempo';

// Cálculo de la racha a partir del calendario de contribuciones.

/** Convierte la lista de días en un mapa de fecha ("2026-11-30") a cantidad de contribuciones. */
export function mapaDeDias(dias: Dia[]): Map<string, number> {
	return new Map(dias.map((dia) => [dia.fecha, dia.cantidad]));
}

/** Contribuciones de la fecha local de hoy (0 si el calendario aún no la trae). */
export function contribucionesHoy(mapa: Map<string, number>, ahora: Date = new Date()): number {
	return mapa.get(fechaLocal(ahora)) ?? 0;
}

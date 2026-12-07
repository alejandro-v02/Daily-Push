import type { Dia } from './github';

// Cálculo de la racha a partir del calendario de contribuciones.

/** Convierte la lista de días en un mapa de fecha ("2026-11-30") a cantidad de contribuciones. */
export function mapaDeDias(dias: Dia[]): Map<string, number> {
	return new Map(dias.map((dia) => [dia.fecha, dia.cantidad]));
}

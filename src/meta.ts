// Meta diaria: cuántas contribuciones reales quieres hacer hoy.

export const META_MINIMA = 1;
export const META_MAXIMA = 10;
export const META_POR_DEFECTO = 1;

export type NivelDeMeta = 'constante' | 'intensivo';

/** Una meta de 1 a 4 es "constante"; de 5 a 10, "intensivo". */
export function nivelDeMeta(meta: number): NivelDeMeta {
	return meta >= 5 ? 'intensivo' : 'constante';
}

/** Deja la meta como un entero entre 1 y 10; un valor inválido vuelve al valor por defecto. */
export function normalizarMeta(valor: unknown): number {
	if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < META_MINIMA) {
		return META_POR_DEFECTO;
	}
	return Math.min(Math.floor(valor), META_MAXIMA);
}

/** "2/5": lo hecho hoy sobre la meta, sin pasarse de la meta. */
export function progresoEnTexto(hoy: number, meta: number): string {
	return `${Math.min(hoy, meta)}/${meta}`;
}

export function metaCumplida(hoy: number, meta: number): boolean {
	return hoy >= meta;
}

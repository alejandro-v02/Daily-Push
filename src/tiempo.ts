/**
 * Devuelve la fecha en el calendario del computador (no en UTC), como "2026-11-30".
 * Se evita `toISOString()` porque convierte a UTC y cerca de la medianoche
 * puede devolver el día anterior o el siguiente.
 */
export function fechaLocal(fecha: Date = new Date()): string {
	const anio = fecha.getFullYear();
	const mes = String(fecha.getMonth() + 1).padStart(2, '0');
	const dia = String(fecha.getDate()).padStart(2, '0');
	return `${anio}-${mes}-${dia}`;
}

export interface Hora {
	horas: number;
	minutos: number;
}

/** Separa un texto "20:00" en horas y minutos. */
export function parsearHora(texto: string): Hora {
	const [horas, minutos] = texto.split(':').map(Number);
	return { horas, minutos };
}

/**
 * Indica si la hora local de hoy ya llegó a `hora` (por ejemplo "20:00").
 * `ahora` solo existe para poder probar la función con una fecha fija.
 */
export function yaPaso(hora: string, ahora: Date = new Date()): boolean {
	const { horas, minutos } = parsearHora(hora);
	const minutosActuales = ahora.getHours() * 60 + ahora.getMinutes();
	return minutosActuales >= horas * 60 + minutos;
}

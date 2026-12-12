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

const FORMATO_HORA = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * Separa un texto "20:00" en horas y minutos.
 * Devuelve `undefined` si no tiene el formato HH:MM de 24 horas.
 */
export function parsearHora(texto: string): Hora | undefined {
	const coincidencia = FORMATO_HORA.exec(texto);
	if (!coincidencia) {
		return undefined;
	}
	return { horas: Number(coincidencia[1]), minutos: Number(coincidencia[2]) };
}

/**
 * Indica si la hora local de hoy ya llegó a `hora` (por ejemplo "20:00").
 * Si `hora` no es válida devuelve `false`.
 * `ahora` solo existe para poder probar la función con una fecha fija.
 */
export function yaPaso(hora: string, ahora: Date = new Date()): boolean {
	const limite = parsearHora(hora);
	if (!limite) {
		return false;
	}
	const minutosActuales = ahora.getHours() * 60 + ahora.getMinutes();
	return minutosActuales >= limite.horas * 60 + limite.minutos;
}

/** Devuelve la hora local como "09:05", con dos dígitos en horas y minutos. */
export function horaCorta(fecha: Date = new Date()): string {
	const horas = String(fecha.getHours()).padStart(2, '0');
	const minutos = String(fecha.getMinutes()).padStart(2, '0');
	return `${horas}:${minutos}`;
}

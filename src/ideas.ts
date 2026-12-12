// Ideas para un commit real: TODOs del código y tareas pequeñas sugeridas.
// Esta parte lee los comentarios TODO y FIXME; las sugerencias generales llegan el día 16.

export type EtiquetaPendiente = 'TODO' | 'FIXME';

export interface PendienteEnTexto {
	etiqueta: EtiquetaPendiente;
	/** Número de línea, empezando en 1 */
	linea: number;
	texto: string;
}

export const SIN_DESCRIPCION = '(sin descripción)';

// Solo cuenta si va dentro de un comentario (//, /*, *, #, <!-- o --) y en mayúsculas,
// para no confundir una variable llamada "todos" o una frase normal con una tarea.
// Admite "TODO: algo", "TODO algo", "TODO(alex): algo" y "FIXME - algo".
const PATRON = /(?:\/\/|\/\*|\*|#|<!--|--)\s*(TODO|FIXME)\b(?:\([^)]*\))?[\s:-]*(.*)$/;

// Cierres de comentario que no son parte de la descripción
const CIERRE = /\s*(?:\*\/|-->)\s*$/;

/** Busca comentarios TODO y FIXME en el contenido de un archivo, uno como máximo por línea. */
export function extraerPendientes(contenido: string): PendienteEnTexto[] {
	const encontrados: PendienteEnTexto[] = [];

	contenido.split(/\r?\n/).forEach((linea, indice) => {
		const coincidencia = PATRON.exec(linea);
		if (!coincidencia) {
			return;
		}
		const texto = coincidencia[2].replace(CIERRE, '').trim();
		encontrados.push({
			etiqueta: coincidencia[1] as EtiquetaPendiente,
			linea: indice + 1,
			texto: texto || SIN_DESCRIPCION,
		});
	});

	return encontrados;
}

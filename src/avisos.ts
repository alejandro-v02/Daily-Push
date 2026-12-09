import * as vscode from 'vscode';
import { diasEnTexto } from './barraEstado';
import { describirPendientes, EstadoGit, SIN_PENDIENTES } from './git';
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

/**
 * Texto del aviso. El último es más directo y dice lo que está en juego.
 * Si hay algo pendiente en Git, lo menciona para que sepas por dónde empezar.
 */
export function mensajeAviso(tipo: TipoAviso, racha: number, git: EstadoGit = SIN_PENDIENTES): string {
	const pendientes = describirPendientes(git);
	const detalle = pendientes.length > 0 ? ` Tienes ${pendientes.join(' y ')}.` : '';

	if (tipo === 'primero') {
		return `Daily Push: hoy todavía no tienes contribuciones en GitHub.${detalle || ' ¿Hacemos un commit real?'}`;
	}
	const enJuego =
		racha > 0
			? `Si no haces un commit hoy, pierdes tu racha de ${diasEnTexto(racha)}.`
			: 'El día se acaba y sigues sin contribuciones.';
	return `Daily Push: último aviso. ${enJuego}${detalle}`;
}

const IDEAS = 'Ideas para un commit';
const HACER_PUSH = 'Hacer push';
const PUBLICAR_RAMA = 'Publicar rama';
const VER_CAMBIOS = 'Ver cambios';
const POSPONER = 'Posponer 30 min';

/** El botón más útil según lo que haya pendiente: subir lo ya commiteado va primero. */
export function botonPrincipal(git: EstadoGit): string {
	if (git.sinPush > 0) {
		return HACER_PUSH;
	}
	if (git.ramasSinPublicar.length > 0) {
		return PUBLICAR_RAMA;
	}
	return git.sinCommit > 0 ? VER_CAMBIOS : IDEAS;
}
const ESPERA_AL_POSPONER_MS = 30 * 60_000;

/** Dónde se guarda el estado; `context.globalState` de VS Code cumple esta forma. */
export interface Memoria {
	get<T>(clave: string): T | undefined;
	update(clave: string, valor: unknown): Thenable<void>;
}

/** Memoria que se pierde al cerrar: se usa cuando no se indica otra. */
function memoriaTemporal(): Memoria {
	const datos = new Map<string, unknown>();
	return {
		get: <T>(clave: string) => datos.get(clave) as T | undefined,
		update: async (clave, valor) => {
			datos.set(clave, valor);
		},
	};
}

interface Guardado {
	/** Claves de los avisos que ya salieron hoy. */
	mostrados: string[];
	/** Mientras no llegue este momento (ms) no se avisa nada. */
	pospuestoHasta: number;
}

const CLAVE_GUARDADO = 'dailyPush.avisos';

/** Lo que `Avisos` necesita del exterior; las pruebas lo reemplazan. */
export interface OpcionesAvisos {
	preguntar?: (mensaje: string, ...botones: string[]) => Thenable<string | undefined>;
	/** Ejecuta un comando de VS Code (git.push, workbench.view.scm...). */
	ejecutar?: (comando: string) => Thenable<unknown>;
	/** Se llama cuando el push que pediste desde el aviso terminó bien. */
	despuesDePush?: () => void;
	reloj?: () => Date;
	memoria?: Memoria;
}

/** Muestra los recordatorios y recuerda cuáles ya salieron para no repetirlos. */
export class Avisos {
	private readonly preguntar: NonNullable<OpcionesAvisos['preguntar']>;
	private readonly ejecutar: NonNullable<OpcionesAvisos['ejecutar']>;
	private readonly despuesDePush: () => void;
	private readonly reloj: () => Date;
	private readonly memoria: Memoria;

	constructor(opciones: OpcionesAvisos = {}) {
		this.preguntar =
			opciones.preguntar ?? ((mensaje, ...botones) => vscode.window.showWarningMessage(mensaje, ...botones));
		this.ejecutar = opciones.ejecutar ?? ((comando) => vscode.commands.executeCommand(comando));
		this.despuesDePush = opciones.despuesDePush ?? (() => {});
		this.reloj = opciones.reloj ?? (() => new Date());
		this.memoria = opciones.memoria ?? memoriaTemporal();
	}

	private leer(): Guardado {
		return this.memoria.get<Guardado>(CLAVE_GUARDADO) ?? { mostrados: [], pospuestoHasta: 0 };
	}

	/** Muestra el aviso que corresponda. No espera la respuesta del usuario. */
	evaluar(
		{ racha, hoy }: { racha: number; hoy: number },
		config: Horas,
		git: EstadoGit = SIN_PENDIENTES
	): void {
		const ahora = this.reloj();
		const guardado = this.leer();
		if (ahora.getTime() < guardado.pospuestoHasta) {
			return;
		}
		const { horaRecordatorio, horaUltimoAviso } = config;
		const tipo = avisoPendiente(
			{ hoy, horaRecordatorio, horaUltimoAviso, ahora },
			new Set(guardado.mostrados)
		);
		if (!tipo) {
			return;
		}
		const clave = claveAviso(tipo, ahora);
		// Solo se conservan las claves de hoy para que la lista no crezca sin fin
		const deHoy = guardado.mostrados.filter((c) => c.startsWith(fechaLocal(ahora)));
		this.memoria.update(CLAVE_GUARDADO, { ...guardado, mostrados: [...deHoy, clave] });

		this.preguntar(mensajeAviso(tipo, racha, git), botonPrincipal(git), POSPONER).then((opcion) => {
			if (opcion === HACER_PUSH) {
				// Si el push falla, VS Code ya muestra su propio error: no se vuelve a revisar
				this.ejecutar('git.push').then(() => this.despuesDePush(), () => {});
			} else if (opcion === PUBLICAR_RAMA) {
				this.ejecutar('git.publish').then(() => this.despuesDePush(), () => {});
			} else if (opcion === VER_CAMBIOS) {
				this.ejecutar('workbench.view.scm');
			} else if (opcion === POSPONER) {
				// Cuenta desde que respondes, y el aviso vuelve a quedar pendiente
				this.memoria.update(CLAVE_GUARDADO, {
					mostrados: this.leer().mostrados.filter((c) => c !== clave),
					pospuestoHasta: this.reloj().getTime() + ESPERA_AL_POSPONER_MS,
				});
			} else if (opcion === IDEAS) {
				// El selector de ideas llega en los días 15 y 16
				vscode.window.showInformationMessage(
					'Daily Push: prueba mejorar el README, documentar una función o escribir un test pequeño.'
				);
			}
		});
	}
}

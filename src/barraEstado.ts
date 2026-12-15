import * as vscode from 'vscode';
import { describirPendientes, EstadoGit, SIN_PENDIENTES } from './git';
import { horaCorta } from './tiempo';

/** Devuelve "1 día" o "12 días" según la cantidad. */
export function diasEnTexto(cantidad: number): string {
	return `${cantidad} ${cantidad === 1 ? 'día' : 'días'}`;
}

/** Devuelve "1 contribución" o "3 contribuciones" según la cantidad. */
export function contribucionesEnTexto(cantidad: number): string {
	return `${cantidad} ${cantidad === 1 ? 'contribución' : 'contribuciones'}`;
}

/** Crea y muestra el indicador de racha en la barra de estado. */
export function crearBarraEstado(): vscode.StatusBarItem {
	const barra = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left);
	mostrarSinDatos(barra);
	barra.show();
	return barra;
}

/** Con sesión de GitHub pero sin datos todavía: racha desconocida, el clic revisa. */
export function mostrarSinDatos(barra: vscode.StatusBarItem): void {
	// Los $(...) son íconos integrados de VS Code
	barra.backgroundColor = undefined;
	barra.text = '$(flame) Racha: ?';
	barra.tooltip = 'Daily Push: haz clic para revisar tu racha ahora';
	// Al hacer clic se ejecuta el comando declarado en package.json
	barra.command = 'dailyPush.revisarAhora';
}

/** Sin sesión de GitHub: invita a conectar y el clic abre el login. */
export function mostrarConectar(barra: vscode.StatusBarItem): void {
	barra.backgroundColor = undefined;
	barra.text = '$(github) Conectar racha';
	barra.tooltip = 'Daily Push: haz clic para conectar con GitHub';
	barra.command = 'dailyPush.conectar';
}

/** La sesión de GitHub venció: el clic pide una nueva, porque reintentar con la misma no sirve. */
export function mostrarReconectar(barra: vscode.StatusBarItem, detalle: string): void {
	barra.backgroundColor = undefined;
	barra.text = '$(github) Reconectar racha';
	barra.tooltip = `Daily Push: ${detalle}\nHaz clic para iniciar sesión de nuevo`;
	barra.command = { title: 'Reconectar con GitHub', command: 'dailyPush.conectar', arguments: [true] };
}

/** No se pudo consultar GitHub: avisa en la barra sin interrumpir; el clic reintenta. */
export function mostrarSinConexion(barra: vscode.StatusBarItem, detalle: string): void {
	barra.backgroundColor = undefined;
	barra.text = '$(cloud-offline) Racha';
	barra.tooltip = `Daily Push: ${detalle}\nHaz clic para reintentar`;
	barra.command = 'dailyPush.revisarAhora';
}

export interface OpcionesBarra {
	/** Pinta la barra con el fondo de advertencia del tema y lo explica en el tooltip */
	enRiesgo?: boolean;
	/** Cuándo se revisó por última vez, para mostrarlo en el tooltip */
	actualizadoA?: Date;
}

/**
 * Muestra la racha actual y las contribuciones de hoy en la barra de estado.
 * Si se indica el estado de Git, el tooltip agrega lo que tienes pendiente.
 */
export function actualizarBarra(
	barra: vscode.StatusBarItem,
	racha: number,
	hoy: number,
	git: EstadoGit = SIN_PENDIENTES,
	{ enRiesgo = false, actualizadoA }: OpcionesBarra = {}
): void {
	const pendientes = describirPendientes(git);

	// El fondo de advertencia es un color del tema: se ve bien en claro y en oscuro
	barra.backgroundColor = enRiesgo ? new vscode.ThemeColor('statusBarItem.warningBackground') : undefined;
	barra.text = `$(flame) ${diasEnTexto(racha)}`;
	// Puede venir de "Reconectar": con datos, el clic vuelve a revisar
	barra.command = 'dailyPush.revisarAhora';
	barra.tooltip = [
		...(enRiesgo ? [`Hoy no has contribuido: tu racha de ${diasEnTexto(racha)} está en juego`] : []),
		`Racha: ${diasEnTexto(racha)}`,
		`Hoy: ${contribucionesEnTexto(hoy)}`,
		...(pendientes.length > 0 ? [`Git: ${pendientes.join(', ')}`] : []),
		...(actualizadoA ? [`Actualizado a las ${horaCorta(actualizadoA)}`] : []),
		'Haz clic para revisar ahora',
	].join('\n');
}

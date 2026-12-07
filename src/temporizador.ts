import * as vscode from 'vscode';

// setInterval no admite esperas mayores (unos 24 días): si se le pasa más, se dispara sin parar
const ESPERA_MAXIMA_MS = 2 ** 31 - 1;

/**
 * Ejecuta `accion` cada `intervaloMinutos`. Se detiene al llamar `dispose()`,
 * así que VS Code lo limpia solo si se guarda en `context.subscriptions`.
 */
export function iniciarTemporizador(accion: () => void, intervaloMinutos: number): vscode.Disposable {
	const espera = Math.min(intervaloMinutos * 60_000, ESPERA_MAXIMA_MS);
	const id = setInterval(accion, espera);
	return new vscode.Disposable(() => clearInterval(id));
}

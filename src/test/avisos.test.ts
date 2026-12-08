import * as assert from 'assert';
import { avisoPendiente, Avisos, claveAviso, Memoria, mensajeAviso } from '../avisos';

const HORAS = { horaRecordatorio: '20:00', horaUltimoAviso: '21:30' };
const a = (horas: number, minutos: number, dia = 11) => new Date(2026, 11, dia, horas, minutos);

// Deja que se resuelva la respuesta simulada del usuario
const esperarRespuesta = () => new Promise((listo) => setTimeout(listo, 10));

function memoria(): Memoria {
	const datos = new Map<string, unknown>();
	return {
		get: <T>(clave: string) => datos.get(clave) as T | undefined,
		update: async (clave, valor) => {
			datos.set(clave, valor);
		},
	};
}

/** Unos avisos con reloj ajustable que registran lo que muestran. */
function preparar(compartida = memoria()) {
	const estado = {
		ahora: a(19, 0),
		respuesta: undefined as string | undefined,
		mostrados: [] as { mensaje: string; botones: string[] }[],
	};
	const avisos = new Avisos({
		reloj: () => estado.ahora,
		memoria: compartida,
		preguntar: (mensaje, ...botones) => {
			estado.mostrados.push({ mensaje, botones });
			return Promise.resolve(estado.respuesta);
		},
	});
	const evaluarA = (fecha: Date, hoy = 0, racha = 4) => {
		estado.ahora = fecha;
		avisos.evaluar({ racha, hoy }, HORAS);
		return estado.mostrados.length;
	};
	return { estado, evaluarA };
}

suite('Recordatorios', () => {
	test('avisoPendiente: nada antes de la hora ni si ya hay contribuciones', () => {
		assert.strictEqual(avisoPendiente({ ...HORAS, hoy: 0, ahora: a(19, 59) }, new Set()), undefined);
		assert.strictEqual(avisoPendiente({ ...HORAS, hoy: 1, ahora: a(22, 0) }, new Set()), undefined);
	});

	test('avisoPendiente: primero a su hora y último a la suya', () => {
		assert.strictEqual(avisoPendiente({ ...HORAS, hoy: 0, ahora: a(20, 0) }, new Set()), 'primero');
		assert.strictEqual(avisoPendiente({ ...HORAS, hoy: 0, ahora: a(21, 30) }, new Set()), 'ultimo');
	});

	test('claveAviso incluye la fecha local', () => {
		assert.strictEqual(claveAviso('primero', a(20, 0)), '2026-12-11:primero');
	});

	test('muestra cada aviso una sola vez aunque se revise muchas veces', () => {
		const { evaluarA } = preparar();

		assert.strictEqual(evaluarA(a(20, 0)), 1);
		assert.strictEqual(evaluarA(a(20, 10)), 1);
		assert.strictEqual(evaluarA(a(21, 30)), 2);
		assert.strictEqual(evaluarA(a(21, 40)), 2);
	});

	test('al abrir VS Code tarde solo sale el último aviso', () => {
		const { estado, evaluarA } = preparar();

		assert.strictEqual(evaluarA(a(22, 0)), 1);
		assert.ok(estado.mostrados[0].mensaje.includes('último aviso'));
	});

	test('al día siguiente los avisos vuelven a salir', () => {
		const { evaluarA } = preparar();

		evaluarA(a(20, 0, 11));

		assert.strictEqual(evaluarA(a(20, 0, 12)), 2);
	});

	test('ofrece los botones de ideas y de posponer', () => {
		const { estado, evaluarA } = preparar();

		evaluarA(a(20, 0));

		assert.deepStrictEqual(estado.mostrados[0].botones, ['Ideas para un commit', 'Posponer 30 min']);
	});

	test('posponer silencia 30 minutos y luego vuelve a avisar', async () => {
		const { estado, evaluarA } = preparar();
		estado.respuesta = 'Posponer 30 min';

		evaluarA(a(20, 0));
		await esperarRespuesta();
		estado.respuesta = undefined;

		assert.strictEqual(evaluarA(a(20, 29)), 1);
		assert.strictEqual(evaluarA(a(20, 30)), 2);
	});

	test('un aviso ya mostrado no se repite tras reiniciar VS Code', () => {
		const compartida = memoria();
		preparar(compartida).evaluarA(a(20, 0));

		// "Reiniciar" es crear otro objeto con la misma memoria
		assert.strictEqual(preparar(compartida).evaluarA(a(20, 10)), 0);
	});

	test('el último aviso dice cuántos días de racha están en juego', () => {
		assert.ok(mensajeAviso('ultimo', 12).includes('12 días'));
		assert.ok(mensajeAviso('ultimo', 1).includes('1 día.'));
		assert.ok(!mensajeAviso('ultimo', 0).includes('racha'));
	});
});

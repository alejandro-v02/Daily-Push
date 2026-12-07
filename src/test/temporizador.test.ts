import * as assert from 'assert';
import { iniciarTemporizador } from '../temporizador';

const dormir = (ms: number) => new Promise((listo) => setTimeout(listo, ms));

// 0.001 minutos = 60 ms
const INTERVALO_CORTO = 0.001;

suite('Temporizador', function () {
	this.timeout(15000);

	test('repite la acción y deja de hacerlo al liberarlo', async () => {
		let veces = 0;
		const temporizador = iniciarTemporizador(() => veces++, INTERVALO_CORTO);

		// Espera dos repeticiones; el margen amplio tolera un equipo cargado
		for (let intento = 0; intento < 200 && veces < 2; intento++) {
			await dormir(25);
		}
		temporizador.dispose();
		const alDetener = veces;
		await dormir(200);

		assert.ok(alDetener >= 2, `solo se ejecutó ${alDetener} veces`);
		assert.strictEqual(veces, alDetener);
	});

	test('no se ejecuta de inmediato', async () => {
		let veces = 0;
		const temporizador = iniciarTemporizador(() => veces++, 10);

		await dormir(100);
		temporizador.dispose();

		assert.strictEqual(veces, 0);
	});

	test('un intervalo enorme no se convierte en una repetición continua', async () => {
		let veces = 0;
		const temporizador = iniciarTemporizador(() => veces++, 1_000_000);

		await dormir(100);
		temporizador.dispose();

		assert.strictEqual(veces, 0);
	});
});

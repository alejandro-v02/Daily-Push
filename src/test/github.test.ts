import * as assert from 'assert';
import { PERMISOS_GITHUB, recuperarSesion } from '../github';

suite('Conexión con GitHub', () => {
	test('solo pide el permiso mínimo read:user', () => {
		assert.deepStrictEqual(PERMISOS_GITHUB, ['read:user']);
	});

	test('sin sesión iniciada, recuperarSesion devuelve undefined y no abre ninguna ventana', async () => {
		// En la copia aislada de VS Code de las pruebas nadie ha iniciado sesión
		assert.strictEqual(await recuperarSesion(), undefined);
	});
});

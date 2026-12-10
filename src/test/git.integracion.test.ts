import * as assert from 'assert';
import * as path from 'path';
import * as vscode from 'vscode';
import { ApiGit, leerEstadoGit, obtenerApiGit, RepositorioGit, resumirEstado } from '../git';

// Estas pruebas hablan con la extensión Git que trae VS Code, no con datos simulados:
// confirman que los campos y comandos que usa Daily Push existen de verdad.
suite('Integración con la extensión Git de VS Code', function () {
	this.timeout(30000);

	test('obtenerApiGit devuelve la API con la lista de repositorios', async () => {
		const api = await obtenerApiGit();

		assert.ok(api, 'la extensión Git debería estar disponible');
		assert.ok(Array.isArray(api.repositories));
	});

	test('leerEstadoGit siempre devuelve números y una lista de ramas', async () => {
		const estado = await leerEstadoGit();

		assert.ok(Number.isInteger(estado.sinPush) && estado.sinPush >= 0);
		assert.ok(Number.isInteger(estado.sinCommit) && estado.sinCommit >= 0);
		assert.ok(Array.isArray(estado.ramasSinPublicar));
	});

	test('un repositorio real tiene los campos que lee resumirEstado', async () => {
		const api = (await obtenerApiGit()) as (ApiGit & {
			openRepository(raiz: vscode.Uri): Promise<(RepositorioGit & { status(): Promise<void> }) | null>;
		}) | undefined;
		assert.ok(api);

		// La carpeta de este mismo proyecto es un repositorio Git
		const raiz = vscode.Uri.file(path.resolve(__dirname, '..', '..'));
		const repositorio = await api.openRepository(raiz);
		assert.ok(repositorio, 'el proyecto debería ser un repositorio Git');
		// El estado se llena de forma asíncrona: hay que pedir que se actualice antes de leerlo
		await repositorio.status();

		const { state } = repositorio;
		const detalle = JSON.stringify(state.HEAD);
		assert.ok(Array.isArray(state.remotes), 'state.remotes');
		assert.ok(Array.isArray(state.indexChanges), 'state.indexChanges');
		assert.ok(Array.isArray(state.workingTreeChanges), 'state.workingTreeChanges');
		assert.ok(Array.isArray(state.mergeChanges), 'state.mergeChanges');
		assert.strictEqual(typeof state.HEAD?.commit, 'string', `state.HEAD.commit (HEAD = ${detalle})`);

		const resumen = resumirEstado({ repositories: [repositorio] });
		assert.ok(resumen.sinPush >= 0 && resumen.sinCommit >= 0);
		const sinCambiosPropios = state.indexChanges.length + state.workingTreeChanges.length === 0;
		if (sinCambiosPropios && state.mergeChanges.length === 0) {
			assert.strictEqual(resumen.sinCommit, 0);
		}
	});

	test('existen los comandos que usan los botones del aviso', async () => {
		await obtenerApiGit();
		const comandos = await vscode.commands.getCommands(true);

		for (const comando of ['git.push', 'git.publish', 'workbench.view.scm']) {
			assert.ok(comandos.includes(comando), `falta el comando ${comando}`);
		}
	});
});

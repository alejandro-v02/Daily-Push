import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';

const RAIZ = path.join(__dirname, '..', '..');
const leer = (archivo: string) => fs.readFileSync(path.join(RAIZ, archivo), 'utf8');
const manifiesto = JSON.parse(leer('package.json'));

// Categorías que acepta el Marketplace de VS Code
const CATEGORIAS = [
	'Programming Languages',
	'Snippets',
	'Linters',
	'Themes',
	'Debuggers',
	'Formatters',
	'Keymaps',
	'SCM Providers',
	'Other',
	'Extension Packs',
	'Language Packs',
	'Data Science',
	'Machine Learning',
	'Visualization',
	'Notebooks',
	'Education',
	'Testing',
];

suite('Listo para publicar', () => {
	test('el editor tiene un formato válido para el Marketplace', () => {
		assert.match(manifiesto.publisher, /^[a-z0-9][a-z0-9-]*$/i);
	});

	test('la versión es semántica y tiene su entrada en el CHANGELOG', () => {
		assert.match(manifiesto.version, /^\d+\.\d+\.\d+$/);
		assert.ok(leer('CHANGELOG.md').includes(`## [${manifiesto.version}]`), 'falta la entrada de esta versión');
	});

	test('las categorías existen y las palabras clave no pasan de 30', () => {
		for (const categoria of manifiesto.categories) {
			assert.ok(CATEGORIAS.includes(categoria), `categoría inválida: ${categoria}`);
		}
		assert.ok(manifiesto.keywords.length <= 30);
		assert.strictEqual(new Set(manifiesto.keywords).size, manifiesto.keywords.length, 'hay palabras repetidas');
	});

	test('la descripción cabe en la ficha de la tienda', () => {
		assert.ok(manifiesto.description.length > 20 && manifiesto.description.length <= 200);
	});

	test('el README no enlaza a rutas locales que el Marketplace no vería', () => {
		// Lo comentado no se muestra, así que no cuenta
		const visible = leer('README.md').replace(/<!--[\s\S]*?-->/g, '');
		const enlaces = [...visible.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]);
		for (const enlace of enlaces) {
			// vsce convierte las rutas de imágenes en direcciones del repositorio, si el archivo existe
			if (enlace.startsWith('images/')) {
				assert.ok(fs.existsSync(path.join(RAIZ, enlace)), `no existe la imagen ${enlace}`);
				continue;
			}
			assert.ok(
				/^(https:\/\/|#|LICENSE$)/.test(enlace),
				`enlace que podría romperse en el Marketplace: ${enlace}`
			);
		}
	});

	test('publicar corre antes todas las pruebas', () => {
		assert.ok(manifiesto.scripts.publicar.startsWith('npm test'));
	});
});

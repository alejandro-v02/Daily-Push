import { defineConfig } from '@vscode/test-cli';

export default defineConfig({
	files: 'out/test/**/*.test.js',
	mocha: {
		// Las primeras pruebas activan extensiones de VS Code (GitHub, Git) y en frío pueden pasar de los 2 s por defecto
		timeout: 15000,
	},
});

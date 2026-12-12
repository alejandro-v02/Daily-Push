// Plantilla de README para proyectos que todavía no tienen uno.

/** Los README.md, readme.txt, README... de una lista de nombres de archivo de la carpeta. */
export function tieneReadme(nombres: string[]): boolean {
	return nombres.some((nombre) => /^readme(\.[a-z]+)?$/i.test(nombre));
}

/** Nombre legible a partir del de la carpeta: "mi-proyecto_v2" pasa a "mi proyecto v2". */
export function tituloDeProyecto(nombreCarpeta: string): string {
	const limpio = nombreCarpeta.replace(/[-_]+/g, ' ').trim();
	return limpio || 'Mi proyecto';
}

/** Un README básico en español, con los apartados que casi todos los proyectos necesitan. */
export function plantillaReadme(nombreCarpeta: string): string {
	return `# ${tituloDeProyecto(nombreCarpeta)}

Describe aquí, en una o dos frases, qué hace este proyecto y para quién es.

## Instalación

\`\`\`bash
# Pasos para dejar el proyecto listo para usar
\`\`\`

## Uso

Explica cómo se usa con un ejemplo corto.

## Contribuir

1. Haz un fork del repositorio.
2. Crea una rama para tu cambio.
3. Haz un commit con un mensaje claro y abre un pull request.

## Licencia

Indica aquí la licencia del proyecto.
`;
}

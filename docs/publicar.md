# Publicar Daily Push en el Marketplace

Publicar es público y no se deshace del todo (una versión publicada se puede retirar, pero su nombre queda reservado). Hazlo solo cuando estés listo.

## Una sola vez

1. **Cuenta de Microsoft.** Entra a <https://dev.azure.com> con ella y crea una organización si no tienes.
2. **Token de acceso personal (PAT).** En Azure DevOps: *User settings* > *Personal access tokens* > *New Token*.
   - Organization: **All accessible organizations**.
   - Scopes: *Custom defined* > **Marketplace** > **Manage**.
   - Copia el token: solo se muestra una vez. **No lo guardes en el repositorio ni lo compartas.**
3. **Editor (publisher).** Créalo en <https://marketplace.visualstudio.com/manage>. Su ID debe ser idéntico al campo `publisher` de `package.json` (hoy `alejandro-v02`). Si eliges otro ID, cámbialo en `package.json`.
4. **Inicia sesión en tu terminal:**

   ```bash
   npx vsce login <tu-publisher>
   ```

   Te pide el token en la terminal; `vsce` lo guarda en tu equipo, no en el proyecto.

## Cada versión

1. Sube la versión: `npm version patch --no-git-tag-version` (o `minor`).
2. Agrega su entrada `## [x.y.z]` al `CHANGELOG.md`: la prueba de publicación lo exige.
3. Revisa el paquete: `npm run package` y mira la lista de archivos.
4. Publica: `npm run publicar`. Corre todas las pruebas y, si pasan, ejecuta `vsce publish`.
5. Unos minutos después aparece en <https://marketplace.visualstudio.com/items?itemName=alejandro-v02.daily-push>.

## Si algo falla

| Mensaje | Causa probable |
| --- | --- |
| `Access Denied` o `401` | El token venció o no tiene el scope **Marketplace > Manage**. |
| `The Personal Access Token verification has failed` | El token es de otra organización: créalo con **All accessible organizations**. |
| `publisher ... not found` | El ID del editor no coincide con el campo `publisher`. |
| `Make sure the version is greater` | Esa versión ya existe: sube el número. |

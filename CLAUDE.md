# CLAUDE.md

## Idioma

Toda la aplicación va en **español** (decisión del producto).

- Todo texto que ve el usuario se escribe en español: etiquetas, botones, placeholders, validaciones, notificaciones, correos y los mensajes de error que devuelve el backend.
- En el frontend se usa voseo rioplatense: "Ingresá", "Registrate", "¿Ya tenés cuenta?".
- Se escribe con tildes y signos de apertura (¿ ¡).
- El código (nombres de variables, funciones, archivos) y los commits siguen en inglés.

## Validaciones

Las reglas de registro están duplicadas en `src/layouts/Register/Register.tsx` y en `src/controllers/users.js` del backend (`../expenseTrackerServer`). Si cambia una, cambiar la otra.

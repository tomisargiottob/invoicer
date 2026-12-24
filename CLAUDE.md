# CLAUDE.md

## Idioma

Toda la aplicación va en **español** (decisión del producto).

- Todo texto que ve el usuario se escribe en español: etiquetas, botones, placeholders, validaciones, notificaciones, correos y los mensajes de error que devuelve el backend.
- En el frontend se usa voseo rioplatense: "Ingresá", "Registrate", "¿Ya tenés cuenta?".
- Se escribe con tildes y signos de apertura (¿ ¡).
- El código (nombres de variables, funciones, archivos) y los commits siguen en inglés.

## Validaciones

Las reglas de registro están duplicadas en `src/layouts/Register/Register.tsx` y en `src/controllers/users.js` del backend (`../expenseTrackerServer`). Si cambia una, cambiar la otra.

## Diseño

Criterios para toda pantalla nueva o rediseñada. La referencia son Login/Registro (`src/components/AuthLayout`), el home (`src/layouts/Home`) y Nueva factura (`src/layouts/NewInvoice`).

### Principios

- **Una acción principal por vista.** Va como botón relleno ("Nueva factura"); el resto, con borde o como enlace.
- **Las acciones destructivas no compiten.** Van al final, como enlace en rojo, separadas de las acciones frecuentes y con confirmación.
- **El estado no depende solo del color.** Siempre lleva texto ("Conectado a AFIP", "Rechazada").
- **Sin textos técnicos.** Nada de enums ni claves internas en pantalla (`PROCESSED`, `FACTURA_C`).
- **Todo lo clickeable es un `<button>` o un `<a>`**, con foco visible. Si solo tiene un ícono, lleva `aria-label`.
- **Los estados vacíos explican qué hacer.**

### Formularios

- Campos agrupados en tarjetas con título; dos columnas, una en mobile.
- Cada campo lleva su `<label>`. Para listas cortas se usa `<select>` nativo.
- Los errores se muestran juntos, arriba del botón principal, con `role="alert"` y diciendo qué corregir.
- Mientras se envía, el botón se deshabilita y lo dice ("Creando…").
- Los estilos de página, tarjetas y campos salen de `src/components/FormPage/index.css` (clases `.form-page-...`); no se copian en cada pantalla.

### Tokens

| Uso | Valor |
| --- | --- |
| Color primario / hover | `#0d658b` / `#0a5270` |
| Texto principal / secundario | `#172033` / `#667085` |
| Fondo de página / superficie | `#f4f7fa` / `#fff` |
| Borde | `#e4e9f0` |
| Peligro | `#b42318` |
| Radio: controles / tarjetas | `8px` / `16px` |
| Sombra de tarjeta | `0 8px 24px rgba(20, 40, 80, 0.08)` |

- Tipografía Montserrat: 500 para texto, 600 para etiquetas y botones, 700 para títulos. Los botones e inputs la heredan (`font-family: inherit`).
- Títulos sin subrayado. El subrayado queda para enlaces.
- Mayúsculas solo en encabezados de tabla, nunca en botones.
- Importes y números con formato `es-AR`; en tablas, los importes van alineados a la derecha.
- Espaciado en múltiplos de 4px.

### Responsive

- Debe funcionar desde 360px de ancho sin scroll horizontal.
- Por debajo de 768px las tarjetas se apilan y los botones ocupan todo el ancho.

### CSS

- El CSS de todas las pantallas se carga junto: las clases de una pantalla llevan su prefijo (`.home-...`) y no se usan selectores sueltos (`h3`).
- `Card`, `Button` y `Title` los comparten pantallas que todavía no se rediseñaron. Para cambiar su aspecto en una sola pantalla, se hace con un selector bajo la clase de esa pantalla.

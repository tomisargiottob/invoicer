// Ingresos brutos máximos de los últimos 12 meses, en pesos. Son los mismos para servicios y para venta de cosas muebles.
// ARCA los actualiza en febrero y en agosto: https://www.afip.gob.ar/monotributo/categorias.asp
// Se repiten en el backend, que los usa para las alertas por correo (constants/AFIP.js). Si cambian, cambiar los dos.
export const monotributoLimits = {
    A: 12009410.45,
    B: 17595182.74,
    C: 24670494.31,
    D: 30628651.43,
    E: 36028231.33,
    F: 45151659.41,
    G: 53995798.87,
    H: 81924660.37,
    I: 91699761.90,
    J: 105012519.20,
    K: 126610838.75,
}

export const MONOTRIBUTO_LIMITS_SINCE = '01/08/2026'

export type MonotributoCategory = keyof typeof monotributoLimits

export const monotributoCategories = Object.keys(monotributoLimits) as MonotributoCategory[]

// La más baja que alcanza para ese importe. Sin resultado, no alcanza ninguna.
// Es solo por lo facturado: ARCA también mira alquileres, energía y superficie
export const getCategoryFor = (billed: number) => monotributoCategories.find((category) => billed <= monotributoLimits[category])

// Quien la supera no tiene a qué categoría pasar: queda fuera del Monotributo
export const LAST_MONOTRIBUTO_CATEGORY: MonotributoCategory = 'K'

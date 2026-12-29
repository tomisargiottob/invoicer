export const ivaRates = ['27', '21', '10.5', '5', '2.5', '0'];

// "Exento" y "No gravado" van con el texto exacto que reconoce el backend
export const untaxedIvas = ['Exento', 'No gravado'];

export const ivaLabel = (iva: string) => (untaxedIvas.includes(iva) ? iva : `${iva.replace('.', ',')}%`);

export function convertXmlToJson(xmlString: string): any {
  const jsonData: {[k:string]: string} = {};
  // eslint-disabled-next-line
  for (const result of xmlString.matchAll(
    /(?:<(\w*)(?:\s[^>]*)*>)((?:(?!<\1).)*)(?:<\/\1>)|<(\w*)(?:\s*)*\/>/gm
  )) {
    const key = result[1] || result[3];
    const value = result[2] && convertXmlToJson(result[2]); //recusrion
    jsonData[key] =
      (value && Object.keys(value).length ? value : result[2]) || null;
  }
  return jsonData;
}

export function convertDateToAAAAMMDD(dateToConvert: Date) {
  const date = new Date(dateToConvert);
  const anio = date.getFullYear();
  const mes = (date.getMonth() + 1).toString().padStart(2, '0');
  const dia = date.getDate().toString().padStart(2, '0');
  return `${anio}${mes}${dia}`;
}

// El día de hoy en Argentina, guardado como el resto de las fechas: a medianoche UTC
export function getArgentineToday() {
  // El formato sueco es yyyy-MM-dd
  return new Date(new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' }));
}

export function convertDateToDDMMAAAASeparated(dateToConvert: Date) {
  const date = new Date(dateToConvert);
  const anio = date.getUTCFullYear();
  const mes = (date.getUTCMonth() + 1).toString().padStart(2, '0');
  const dia = date.getUTCDate().toString().padStart(2, '0');
  return `${dia}/${mes}/${anio}`;
}

export function convertDateToDDMMAAAASeparated2(dateToConvert: Date | string) {
  const date = new Date(dateToConvert);
  const anio = date.getUTCFullYear();
  const mes = (date.getUTCMonth() + 1).toString().padStart(2, '0');
  const dia = date.getUTCDate().toString().padStart(2, '0');
  return `${dia}/${mes}/${anio}`;
}

// Con el punto de venta, como figura en el comprobante: 00001-00000002
export function formatInvoiceNumber(number: number, salePoint: string) {
  return `${salePoint.padStart(5, '0')}-${String(number).padStart(8, '0')}`;
}

export function formatCurrency(amount: number) {
  return amount.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
}

// Sin centavos, para los listados y resúmenes. Dentro de la factura va el importe exacto
export function formatRoundedCurrency(amount: number) {
  return amount.toLocaleString('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

export default {};

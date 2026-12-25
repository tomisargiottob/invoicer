export const isBlank = (value: unknown) => value === undefined || value === null || String(value).trim() === '';

// Excel guarda las fechas como días desde 1900; si la celda es de texto llega como DD/MM/AAAA
export const parseExcelDate = (value: unknown): Date | null => {
  if (typeof value === 'number') {
    const date = new Date(Math.floor(value - 25569) * 86400 * 1000);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const match = String(value).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return null;
  const [day, month, year] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 ? date : null;
};

// Un texto como "1.500" es ambiguo (¿mil quinientos o uno y medio?), así que no se acepta
export const parseExcelAmount = (value: unknown): number | null => {
  if (typeof value === 'number') return value;
  const text = String(value).trim();
  return /^-?\d+(,\d+)?$/.test(text) ? Number(text.replace(',', '.')) : null;
};

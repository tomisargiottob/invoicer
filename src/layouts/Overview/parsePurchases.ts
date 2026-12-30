import * as XLSX from 'xlsx';
import { isBlank, parseExcelDate } from '../../utils/excel';
import { normalizeText } from '../../utils/text';
import { getPeriodMonth } from './status';

// Lee el archivo de Mis Comprobantes Recibidos de ARCA, en Excel o CSV, y suma el IVA de un mes.
// Las columnas se buscan por nombre: ARCA cambió su orden y sus títulos más de una vez

export interface ParsedPurchases {
  amount: number;
  /** Comprobantes que se sumaron */
  count: number;
  /** De otros meses */
  otherMonths: number;
  /** Del mes, pero sin IVA para descontar: B, C y otros */
  withoutCredit: number;
}

/** Lo que hay que corregir, para mostrarle al usuario */
export class PurchasesError extends Error {}

const MAX_TITLE_ROWS = 10;

// Algunos archivos traen solo el código del comprobante. Los A y M, que son los que permiten descontar el IVA
const CREDIT_NOTE_CODES = [3, 53, 112, 119, 203];
const CREDITABLE_CODES = [1, 2, 4, 17, 51, 52, 54, 60, 63, 81, 115, 118, 120, 201, 202, ...CREDIT_NOTE_CODES];

const parseType = (value: unknown) => {
  const text = normalizeText(String(value));
  const code = Number(text.match(/^\d+/)?.[0]);
  const isOnlyCode = /^\d+$/.test(text);
  return {
    isCreditable: isOnlyCode ? CREDITABLE_CODES.includes(code) : /\s[am]$/.test(text),
    isCreditNote: isOnlyCode ? CREDIT_NOTE_CODES.includes(code) : text.includes('nota de credito'),
  };
};

// "1.234,56" o "1234.56". Un punto con tres decimales es ambiguo y no se acepta
const parseAmount = (value: unknown) => {
  if (isBlank(value)) return 0;
  if (typeof value === 'number') return value;
  const text = String(value).trim();
  if (/^-?(\d+|\d{1,3}(\.\d{3})+),\d+$/.test(text)) return Number(text.replace(/\./g, '').replace(',', '.'));
  return /^-?\d+(\.(\d{1,2}|\d{4,}))?$/.test(text) ? Number(text) : null;
};

// "1450,50" o "1450.500000": nunca lleva puntos de miles
const parseRate = (value: unknown) => {
  if (isBlank(value)) return null;
  const rate = Number(String(value).trim().replace(',', '.'));
  return Number.isFinite(rate) && rate > 0 ? rate : null;
};

const parseDate = (value: unknown) => {
  const isIso = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value);
  const date = isIso ? new Date(value.slice(0, 10)) : parseExcelDate(value);
  return date && !Number.isNaN(date.getTime()) ? date : null;
};

const readRows = (data: ArrayBuffer, fileName: string) => {
  const getWorkbook = () => {
    if (!/\.csv$/i.test(fileName)) return XLSX.read(data);
    let text;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(data);
    } catch (err) {
      text = new TextDecoder('windows-1252').decode(data);
    }
    // Sin raw, 05/12/2026 se lee como 12 de mayo
    return XLSX.read(text, { type: 'string', raw: true });
  };
  const { Sheets, SheetNames } = getWorkbook();
  return XLSX.utils.sheet_to_json<unknown[]>(Sheets[SheetNames[0]], { header: 1, blankrows: true });
};

const findColumns = (rows: unknown[][]) => {
  for (let index = 0; index < Math.min(rows.length, MAX_TITLE_ROWS); index += 1) {
    const titles = Array.from(rows[index] ?? [], (title) => normalizeText(String(title ?? '')));
    const find = (pattern: RegExp) => titles.findIndex((title) => pattern.test(title));
    const date = find(/^fecha/);
    const type = find(/^tipo( de comprobante)?$/);
    const total = find(/^total iva$/);
    const single = find(/^iva$/);
    const rates = titles.flatMap((title, column) => (/^iva \d/.test(title) ? [column] : []));
    const vat = [total, single].filter((column) => column >= 0).slice(0, 1);
    if (date >= 0 && type >= 0 && (vat.length || rates.length)) {
      return {
        headerRow: index, date, type,
        vat: vat.length ? vat : rates,
        rate: find(/^tipo (de )?cambio$/),
        currency: find(/^moneda$/),
        issuer: find(/emisor/),
        recipient: find(/^nro\.? doc\.? receptor$/),
      };
    }
  }
  return null;
};

const isPesos = (value: unknown) => isBlank(value) || ['$', 'pes', 'ars', 'pesos', 'pesos argentinos'].includes(normalizeText(String(value)));

export const parsePurchases = (
  data: ArrayBuffer, fileName: string, { cuit, period }: { cuit: string; period: string },
): ParsedPurchases => {
  let rows: unknown[][];
  try {
    rows = readRows(data, fileName);
  } catch (err) {
    throw new PurchasesError('No pudimos leer el archivo. Subilo como lo descargaste de ARCA, en Excel o CSV.');
  }
  const columns = findColumns(rows);
  if (!columns) {
    throw new PurchasesError('Este archivo no tiene las columnas de Mis Comprobantes. Descargalo de ARCA, desde Mis Comprobantes > Recibidos.');
  }
  const heading = [fileName, ...rows.slice(0, columns.headerRow).flat()].join(' ');
  if (columns.issuer < 0 || /emitidos/i.test(heading)) {
    throw new PurchasesError('Este archivo es de comprobantes emitidos. Las compras están en Mis Comprobantes > Recibidos.');
  }

  const items = rows.slice(columns.headerRow + 1)
    .map((cells, index) => ({ cells: cells ?? [], row: columns.headerRow + index + 2 }))
    .filter(({ cells }) => !isBlank(cells[columns.date]) || !isBlank(cells[columns.type]));

  const ownCuit = cuit.replace(/\D/g, '');
  const recipients = columns.recipient < 0 ? [] : items.map(({ cells }) => String(cells[columns.recipient] ?? '').replace(/\D/g, ''));
  const headingCuit = heading.match(/CUIT\D{0,3}(\d{11})(?!\d)/i)?.[1];
  const otherCuit = [headingCuit, ...recipients].find((found) => found?.length === 11 && found !== ownCuit);
  if (otherCuit) throw new PurchasesError(`Este archivo es de otro CUIT (${otherCuit}).`);

  const parsed: ParsedPurchases = { amount: 0, count: 0, otherMonths: 0, withoutCredit: 0 };
  items.forEach(({ cells, row }) => {
    const date = parseDate(cells[columns.date]);
    if (!date) throw new PurchasesError(`No pudimos leer la fecha de la fila ${row}.`);
    if (date.toISOString().slice(0, 7) !== period) {
      parsed.otherMonths += 1;
      return;
    }
    const { isCreditable, isCreditNote } = parseType(cells[columns.type]);
    if (!isCreditable) {
      parsed.withoutCredit += 1;
      return;
    }
    const amounts = columns.vat.map((column) => parseAmount(cells[column]));
    if (amounts.includes(null)) throw new PurchasesError(`No pudimos leer el IVA de la fila ${row}.`);
    const rate = isPesos(cells[columns.currency]) ? 1 : parseRate(cells[columns.rate]);
    if (rate === null) throw new PurchasesError(`Falta el tipo de cambio en la fila ${row}.`);
    // Las notas de crédito vienen en positivo
    const vat = Math.abs(amounts.reduce<number>((sum, amount) => sum + (amount ?? 0), 0)) * rate;
    parsed.amount += isCreditNote ? -vat : vat;
    parsed.count += 1;
  });
  if (!parsed.count && !parsed.withoutCredit) {
    throw new PurchasesError(`El archivo no tiene comprobantes de ${getPeriodMonth(period)}. Si no hubo compras, escribí 0 en el importe.`);
  }
  return { ...parsed, amount: Math.round(parsed.amount * 100) / 100 };
};

// Lo que escribe el usuario: "150.000", "150000,50" o "$ 150.000,50"
export const parseTypedAmount = (value: string) => {
  const text = value.replace(/[$\s]/g, '');
  if (/^-?(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(text)) return Number(text.replace(/\./g, '').replace(',', '.'));
  return /^-?\d+\.\d{1,2}$/.test(text) ? Number(text) : null;
};

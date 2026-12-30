import { InvoiceItem } from '../../class/Invoice/interface/IInvoice';
import {
  CUIT_DOCUMENT_TYPE,
  DNI_DOCUMENT_TYPE,
  FINAL_CONSUMER_DOCUMENT_TYPE,
  FINAL_CONSUMER_RECIPIENT,
} from '../../class/Invoice/types/DocumentTypes';
import InvoiceTypes, { AllowedVats } from '../../class/Invoice/types/InvoiceTypes';
import {
  FINAL_CONSUMER,
  allowsFinalConsumer,
  getDefaultVatCondition,
  isVatConditionAllowed,
  parseVatCondition,
} from '../../class/Invoice/types/VatConditions';
import { RegisterTypes, defaultInvoiceType } from '../../class/Profile/types/RegisterTypes';
import { isBlank, parseExcelAmount, parseExcelDate } from '../../utils/excel';
import { getArgentineToday } from '../../utils/utils';

const MAX_DAYS_FROM_TODAY = 10;

export interface InvoiceRow {
  [column: string]: unknown;
  FACTURA_TIPO?: InvoiceTypes;
  NOMBRE_COMPLETO?: string;
  DNI?: string | number;
  DIRECCION: string;
  CONDICION_IVA?: string | number;
  __rowNum__: number;
}

export interface ParsedInvoice {
  // La fila de la planilla
  row: number;
  // Sin fecha se factura con la del día
  date?: Date;
  startDate?: Date;
  endDate?: Date;
  invoiceType: InvoiceTypes;
  destinatary: string;
  destinataryDocument: string;
  destinataryDocumentType: string;
  destinataryAddress: string;
  destinataryVatCondition?: number;
  items: InvoiceItem[];
}

// Exento y No gravado van con el texto exacto que reconoce el backend. Las plantillas viejas dicen "Excento".
const parseVatRate = (value: unknown): number | string | null => {
  const text = String(value).trim().toLowerCase();
  if (text === 'exento' || text === 'excento') return 'Exento';
  if (text === 'no gravado') return 'No gravado';
  const rate = Number(text.replace(',', '.'));
  return AllowedVats.includes(rate) ? rate : null;
};

// Se puede escribir con puntos, guiones o espacios. Un 0 es lo mismo que dejarlo vacío
const parseDocument = (value: unknown) => {
  const document = String(value ?? '').replace(/[.\-\s]/g, '');
  return /^0*$/.test(document) ? '' : document;
};

// Los DNI más viejos tienen 7 números
const getDocumentType = (document: string) => {
  if (/^\d{7,8}$/.test(document)) return DNI_DOCUMENT_TYPE;
  if (/^\d{11}$/.test(document)) return CUIT_DOCUMENT_TYPE;
  return '';
};

const parseItems = (row: InvoiceRow, defaultVat: number, errors: string[]) => {
  const rowNumber = row.__rowNum__ + 1;
  // Una columna DESCRIPCION_1, UNIDADES_1, UNITARIO_1 e IVA_1 por ítem
  const cells: { [itemNumber: string]: { [name: string]: unknown } } = {};
  Object.entries(row).forEach(([column, value]) => {
    const match = column.trim().match(/^(descripcion|unidades|iva|unitario)_(\d+)$/i);
    if (!match || isBlank(value)) return;
    cells[match[2]] = { ...cells[match[2]], [match[1].toUpperCase()]: value };
  });

  const parseNumber = (name: string, itemNumber: string) => {
    const value = cells[itemNumber][name];
    const amount = parseExcelAmount(value);
    if (isBlank(value)) errors.push(`Falta ${name}_${itemNumber} en la fila ${rowNumber}.`);
    else if (amount === null)
      errors.push(`${name}_${itemNumber} de la fila ${rowNumber} tiene que ser un número, sin puntos de miles ni símbolos.`);
    else if (amount === 0) errors.push(`${name}_${itemNumber} de la fila ${rowNumber} no puede ser 0.`);
    return amount ?? 0;
  };

  const itemNumbers = Object.keys(cells);
  if (!itemNumbers.length)
    errors.push(`La fila ${rowNumber} no tiene ítems. Completá DESCRIPCION_1, UNIDADES_1 y UNITARIO_1.`);

  return itemNumbers.map((itemNumber): InvoiceItem => {
    const { DESCRIPCION, IVA } = cells[itemNumber];
    if (isBlank(DESCRIPCION)) errors.push(`Falta DESCRIPCION_${itemNumber} en la fila ${rowNumber}.`);
    const units = parseNumber('UNIDADES', itemNumber);
    const unitValue = parseNumber('UNITARIO', itemNumber);
    // Es opcional: la plantilla de monotributo no tiene esta columna
    const iva = isBlank(IVA) ? defaultVat : parseVatRate(IVA);
    if (iva === null)
      errors.push(`IVA_${itemNumber} de la fila ${rowNumber} no es válido. Usá 0; 2,5; 5; 10,5; 21; 27; Exento o No gravado.`);
    return { description: String(DESCRIPCION ?? ''), units, unitValue, iva: iva ?? undefined };
  });
};

const parseRow = (row: InvoiceRow, registerType: RegisterTypes, defaultVat: number, errors: string[]): ParsedInvoice => {
  const rowNumber = row.__rowNum__ + 1;

  const parseDate = (column: string) => {
    if (isBlank(row[column])) return undefined;
    const date = parseExcelDate(row[column]);
    if (!date) errors.push(`${column} de la fila ${rowNumber} no es una fecha válida. Usá el formato DD/MM/AAAA.`);
    return date || undefined;
  };

  const invoiceType = String(row.FACTURA_TIPO || defaultInvoiceType[registerType]).trim().toUpperCase() as InvoiceTypes;
  if (!row.FACTURA_TIPO && registerType === RegisterTypes.RESPONSABLE_INSCRIPTO)
    errors.push(`Falta FACTURA_TIPO en la fila ${rowNumber}. Indicá A o B.`);

  const date = parseDate('FECHA');
  const minLimit = getArgentineToday();
  minLimit.setUTCDate(minLimit.getUTCDate() - MAX_DAYS_FROM_TODAY);
  const maxLimit = getArgentineToday();
  maxLimit.setUTCDate(maxLimit.getUTCDate() + MAX_DAYS_FROM_TODAY);
  if (date && date > maxLimit)
    errors.push(`La FECHA de la fila ${rowNumber} no puede ser más de ${MAX_DAYS_FROM_TODAY} días posterior a hoy.`);
  if (date && date < minLimit)
    errors.push(`La FECHA de la fila ${rowNumber} no puede ser más de ${MAX_DAYS_FROM_TODAY} días anterior a hoy.`);
  const startDate = parseDate('PERIODO_DESDE');
  const endDate = parseDate('PERIODO_HASTA');

  const document = parseDocument(row.DNI);
  const documentType = getDocumentType(document);
  const destinataryVatCondition = row.CONDICION_IVA
    ? parseVatCondition(row.CONDICION_IVA)
    : getDefaultVatCondition(documentType, invoiceType);
  // Sin DNI hay que elegir la condición, para que un DNI olvidado no pase como consumidor final
  const isUnidentified = !document && destinataryVatCondition === FINAL_CONSUMER && allowsFinalConsumer(invoiceType);

  if (!row.NOMBRE_COMPLETO && !isUnidentified) errors.push(`Falta NOMBRE_COMPLETO en la fila ${rowNumber}.`);
  if (!document && !isUnidentified)
    errors.push(allowsFinalConsumer(invoiceType)
      ? `Falta DNI en la fila ${rowNumber}. Si es un consumidor final sin identificar, elegí "Consumidor Final" en CONDICION_IVA.`
      : `Falta DNI en la fila ${rowNumber}.`);
  if (document && !documentType)
    errors.push(`El DNI de la fila ${rowNumber} no es válido. Ingresá un DNI de 7 u 8 números o un CUIT de 11.`);
  if ((documentType || row.CONDICION_IVA) && (row.FACTURA_TIPO || registerType === RegisterTypes.MONOTRIBUTO)) {
    if (!destinataryVatCondition)
      errors.push(row.CONDICION_IVA
        ? `La CONDICION_IVA de la fila ${rowNumber} no es válida. Elegí una de la lista de la plantilla.`
        : `Falta CONDICION_IVA en la fila ${rowNumber}. Es obligatoria para CUIT y para facturas A.`);
    else if (!isVatConditionAllowed(destinataryVatCondition, invoiceType))
      errors.push(`La CONDICION_IVA de la fila ${rowNumber} no corresponde a una factura ${invoiceType}.`);
  }

  return {
    row: rowNumber,
    date,
    startDate,
    endDate,
    invoiceType,
    destinatary: row.NOMBRE_COMPLETO || FINAL_CONSUMER_RECIPIENT.destinatary,
    destinataryDocument: isUnidentified ? FINAL_CONSUMER_RECIPIENT.destinataryDocument : document,
    destinataryDocumentType: isUnidentified ? FINAL_CONSUMER_DOCUMENT_TYPE : documentType,
    destinataryAddress: row.DIRECCION,
    destinataryVatCondition,
    items: parseItems(row, defaultVat, errors),
  };
};

const parseInvoiceRows = (rows: InvoiceRow[], registerType: RegisterTypes, defaultVat: number) => {
  const errors: string[] = [];
  const invoices = rows.map((row) => parseRow(row, registerType, defaultVat, errors));
  return { invoices, errors };
};

export default parseInvoiceRows;

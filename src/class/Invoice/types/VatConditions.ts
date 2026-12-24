import InvoiceTypes from './InvoiceTypes';
import { DNI_DOCUMENT_TYPE, FINAL_CONSUMER_DOCUMENT_TYPE } from './DocumentTypes';

// Condición frente al IVA del receptor (RG 5616), con los códigos de AFIP.
// Se repite en el backend (constants/AFIP.js). Si cambia una, cambiar la otra.
export const FINAL_CONSUMER = 5;

export interface VatCondition {
  code: number;
  label: string;
}

const classAVatConditions: VatCondition[] = [
  { code: 1, label: 'Responsable Inscripto' },
  { code: 6, label: 'Responsable Monotributo' },
  { code: 13, label: 'Monotributista Social' },
  { code: 16, label: 'Monotributo Trabajador Independiente Promovido' },
];

const classBVatConditions: VatCondition[] = [
  { code: FINAL_CONSUMER, label: 'Consumidor Final' },
  { code: 4, label: 'Exento' },
  { code: 7, label: 'No Categorizado' },
  { code: 8, label: 'Proveedor del Exterior' },
  { code: 9, label: 'Cliente del Exterior' },
  { code: 10, label: 'IVA Liberado Ley 19.640' },
  { code: 15, label: 'IVA No Alcanzado' },
];

const allVatConditions = [...classAVatConditions, ...classBVatConditions];

const vatConditionsByClass: { [k: string]: VatCondition[] } = {
  A: classAVatConditions,
  B: classBVatConditions,
  C: allVatConditions,
};

export const getVatConditions = (invoiceType?: InvoiceTypes | null) =>
  invoiceType ? vatConditionsByClass[invoiceType.toUpperCase().slice(-1)] || [] : [];

export const isVatConditionAllowed = (code: number | undefined, invoiceType?: InvoiceTypes | null) =>
  getVatConditions(invoiceType).some((condition) => condition.code === code);

export const vatConditionLabel = (code?: number) =>
  allVatConditions.find((condition) => condition.code === code)?.label;

// La factura A no admite consumidores finales
export const allowsFinalConsumer = (invoiceType?: InvoiceTypes | null) =>
  isVatConditionAllowed(FINAL_CONSUMER, invoiceType);

// Con DNI o sin identificar, en factura B o C, se propone Consumidor Final. Con CUIT hay que elegirla siempre.
export const getDefaultVatCondition = (documentType: string, invoiceType?: InvoiceTypes | null) =>
  [DNI_DOCUMENT_TYPE, FINAL_CONSUMER_DOCUMENT_TYPE].includes(documentType) && allowsFinalConsumer(invoiceType)
    ? FINAL_CONSUMER
    : undefined;

const normalize = (value: string) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

// Acepta el nombre o el código, como puede venir en el Excel.
export const parseVatCondition = (value: string | number) =>
  allVatConditions.find(
    ({ code, label }) => String(code) === String(value).trim() || normalize(label) === normalize(String(value))
  )?.code;

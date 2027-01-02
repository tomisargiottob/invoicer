import { v4 as uuid } from 'uuid';
import type Invoice from '../class/Invoice/Invoice';
import InvoiceTypes from '../class/Invoice/types/InvoiceTypes';
import type { SalesChannel } from '../class/Invoice/types/SalesChannels';
import StatusTypes from '../class/Invoice/types/StatusTypes';
import { CUIT_DOCUMENT_TYPE, DNI_DOCUMENT_TYPE, FINAL_CONSUMER_DOCUMENT_TYPE, FINAL_CONSUMER_RECIPIENT } from '../class/Invoice/types/DocumentTypes';
import { FINAL_CONSUMER } from '../class/Invoice/types/VatConditions';
import { MonotributoCategory, monotributoLimits } from '../class/Profile/types/MonotributoCategories';
import { RegisterTypes } from '../class/Profile/types/RegisterTypes';
import type { Customer, Product } from '../requests/catalogRequests';
import type { InvoiceDesign, PurchaseVat } from '../requests/cuitRequests';
import type { RecurringInvoice, RecurringInvoiceRun } from '../requests/recurringRequests';
import type { Sale, SalesAccount } from '../requests/salesRequests';
import type { CuitAccountInput } from '../store/CuitSlice';
import { normalizeText } from '../utils/text';
import { getArgentineToday } from '../utils/utils';
import type { DemoProfile } from './session';

// Personas, empresas, documentos y CUIT inventados: los números no pueden ser de nadie

export type DemoInvoice = Pick<Invoice, 'number' | 'invoiceType' | 'destinatary' | 'destinataryDocumentType'
  | 'destinataryDocument' | 'destinataryAddress' | 'destinataryVatCondition' | 'items' | 'status' | 'cae' | 'saleOrder' | 'origin' | 'version' | 'asociatedInvoice'> & {
    _id: string;
    date: string;
  };

export type DemoSale = Omit<Sale, 'status' | 'invoice'>;

// El nombre sale de su cliente
export type DemoRecurring = Omit<RecurringInvoice, 'customerName'>;
export type DemoRecurringRun = Omit<RecurringInvoiceRun, 'customerName'>;

export interface DemoCuit {
  account: CuitAccountInput & { id: string; delegated: boolean; monotributoAlerts: number[] };
  /** De la más nueva a la más vieja */
  invoices: DemoInvoice[];
  balances: { date: string; amount: number }[];
  /** El vencimiento del IVA y las compras de ese mes. Solo se usa en los responsables inscriptos */
  vatDueDate: string;
  purchaseVat: PurchaseVat | null;
  salesAccounts: SalesAccount[];
  sales: DemoSale[];
  design: Partial<InvoiceDesign>;
  customers: Customer[];
  products: Product[];
  recurringInvoices: DemoRecurring[];
  recurringRuns: DemoRecurringRun[];
}

export const DEMO_CAE = '00000000000000';

const VAT = 21;
const RESPONSABLE_INSCRIPTO_CONDITION = 1;

const daysAgo = (days: number) => {
  const date = getArgentineToday();
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString();
};

const monthsAgo = (months: number) => {
  const today = getArgentineToday();
  return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - months, 1)).toISOString();
};

export const getTotal = ({ items }: Pick<DemoInvoice, 'items'>) =>
  items.reduce((total, { units, unitValue }) => total + Number(units) * Number(unitValue), 0);

// [destinatario, descripción, importe, tipo]. La factura A va a una empresa y las demás, a una persona
type InvoiceSample = [string, string, number, InvoiceTypes?];

const createInvoices = (cuitId: string, samples: InvoiceSample[]): Omit<DemoInvoice, 'number'>[] =>
  samples.map(([destinatary, description, unitValue, invoiceType = InvoiceTypes.C], index) => {
    const isCompany = invoiceType === InvoiceTypes.A;
    return {
      _id: `${cuitId}-invoice-${index}`,
      date: daysAgo(index * 2),
      invoiceType,
      destinatary,
      destinataryDocumentType: isCompany ? CUIT_DOCUMENT_TYPE : DNI_DOCUMENT_TYPE,
      destinataryDocument: isCompany ? `3000000${String(50 + index)}00` : `0000000${index % 10}`,
      destinataryAddress: 'Calle Ejemplo 123',
      destinataryVatCondition: isCompany ? RESPONSABLE_INSCRIPTO_CONDITION : FINAL_CONSUMER,
      items: [{ description, units: 1, unitValue, iva: invoiceType === InvoiceTypes.C ? 0 : VAT }],
      status: StatusTypes.PROCESSED,
      cae: DEMO_CAE,
      origin: 'MANUAL',
      version: 'v2',
    };
  });

type DemoCatalog = Pick<DemoCuit, 'customers' | 'products'>;

export const isSameCustomer = (customer: Omit<Customer, 'id'>, other: Omit<Customer, 'id'>) =>
  customer.document !== '' && customer.document === other.document;
export const isSameProduct = (product: Omit<Product, 'id'>, other: Omit<Product, 'id'>) =>
  normalizeText(product.name) === normalizeText(other.name);

// Agrega lo que falta y completa el cliente elegido, igual que el backend: lo que ya está no cambia
export const saveToCatalog = ({ customers, products }: DemoCatalog, invoice: DemoInvoice | Omit<DemoInvoice, 'number'>, mailTo = '', customerId?: string) => {
  const customer = {
    id: uuid(),
    name: invoice.destinatary,
    documentType: invoice.destinataryDocumentType,
    document: invoice.destinataryDocument,
    vatCondition: invoice.destinataryVatCondition!,
    email: mailTo,
  };
  const isIdentified = customer.documentType !== FINAL_CONSUMER_DOCUMENT_TYPE;
  const isSaved = customers.some((item) => isSameCustomer(item, customer));
  const chosen = customers.find(({ id }) => id === customerId);
  if (chosen && !chosen.document && isIdentified && !isSaved) {
    const { documentType, document, vatCondition } = customer;
    Object.assign(chosen, { documentType, document, vatCondition });
  } else if (isIdentified && !isSaved) {
    customers.push(customer);
  }
  if (chosen && !chosen.email && chosen.document === (isIdentified ? customer.document : '')) chosen.email = mailTo;
  invoice.items.forEach(({ description, unitValue, iva }) => {
    const product = { id: uuid(), name: description!, unitValue: Number(unitValue), iva: String(iva) };
    if (!products.some((item) => isSameProduct(item, product))) products.push(product);
  });
};

const createCatalog = (invoices: Omit<DemoInvoice, 'number'>[]) => {
  const catalog: DemoCatalog = { customers: [], products: [] };
  invoices.forEach((invoice) => saveToCatalog(catalog, invoice));
  return catalog;
};

// Las que se facturan solas salen dentro de unos días. De las otras, la de hoy espera la aprobación
const DAYS_TO_NEXT = 5;

// [posición de la factura que se repite todos los meses, si se factura sola]
type RecurringSample = [number, boolean];

const createRecurring = (
  cuitId: string, samples: RecurringSample[], invoices: Omit<DemoInvoice, 'number'>[], { customers, products }: DemoCatalog,
): Pick<DemoCuit, 'recurringInvoices' | 'recurringRuns'> => {
  const recurringInvoices = samples.map(([index, automatic]): DemoRecurring => {
    const { invoiceType, destinataryDocument, items } = invoices[index];
    const date = daysAgo(automatic ? -DAYS_TO_NEXT : 0);
    return {
      id: `${cuitId}-recurring-${index}`,
      customer: customers.find(({ document }) => document === destinataryDocument)!.id,
      invoiceType,
      items: items.map((item) => ({ ...item, product: products.find(({ name }) => name === item.description)!.id })),
      schedule: { unit: 'MONTH', interval: 1, monthDay: new Date(date).getUTCDate() },
      nextDate: date,
      automatic,
      active: true,
    };
  });
  return { recurringInvoices, recurringRuns: [] };
};

const LAST_NUMBER = 150;

// Cada tipo de comprobante lleva su propia numeración, en el orden de las fechas
const numberInvoices = (invoices: Omit<DemoInvoice, 'number'>[]) => {
  const sorted = [...invoices].sort((previous, next) => next.date.localeCompare(previous.date));
  return sorted.map((invoice, index): DemoInvoice => ({
    ...invoice,
    number: LAST_NUMBER - sorted.slice(0, index).filter(({ invoiceType }) => invoiceType === invoice.invoiceType).length,
  }));
};

// Cuánto se facturó cada mes respecto del promedio, para que el gráfico no sea parejo
const MONTH_WEIGHTS = [0.8, 0.75, 0.9, 1.05, 0.95, 1.05, 1.15, 0.95, 1.1, 1.15, 1.15];

// El total de los 11 meses anteriores al actual
const createHistory = (total: number) => MONTH_WEIGHTS.map((weight, index) => ({
  date: monthsAgo(MONTH_WEIGHTS.length - index),
  amount: Math.round((total / MONTH_WEIGHTS.length) * weight),
}));

const storeAccounts: SalesAccount[] = [
  { channel: 'tiendanube', accountId: '1', name: 'Tienda Ejemplo' },
  { channel: 'mercadolibre', accountId: '2', name: 'TIENDAEJEMPLO' },
  { channel: 'mercadopago', accountId: '3', name: 'TIENDAEJEMPLO', includeTransfers: false },
];

// [canal, número, comprador, descripción, importe, días]. Sin comprador es un cobro de alguien sin identificar
type SaleSample = [SalesChannel, number, string, string, number, number];

const saleSamples: SaleSample[] = [
  ['tiendanube', 1048, 'Comprador de ejemplo 1', 'Mochila urbana', 38900, 0],
  ['mercadolibre', 200000129, 'Comprador de ejemplo 2', 'Botella térmica', 23000, 0],
  ['mercadopago', 100000000108, '', 'Cobro con QR', 18500, 1],
  ['tiendanube', 1047, 'Comprador de ejemplo 3', 'Campera liviana', 61900, 1],
  ['mercadolibre', 200000128, 'Comprador de ejemplo 4', 'Taza de cerámica', 17300, 2],
  ['mercadopago', 100000000107, '', 'Cobro con QR', 9800, 3],
  ['tiendanube', 1046, 'Comprador de ejemplo 5', 'Remera lisa', 24500, 4],
  ['mercadolibre', 200000127, 'Comprador de ejemplo 6', 'Gorra', 15200, 6],
  ['tiendanube', 1045, 'Comprador de ejemplo 7', 'Buzo con capucha', 52400, 9],
  ['mercadolibre', 200000126, 'Comprador de ejemplo 8', 'Set de medias', 12800, 12],
];
// Las más viejas ya se facturaron
const INVOICED_SALES = 2;
// Le falta el documento: muestra cómo se completa una venta antes de facturarla
const INCOMPLETE_SALE = 1047;

const createSales = (invoiceType: InvoiceTypes): DemoSale[] => saleSamples.map(([channel, number, customer, description, total, days], index) => {
  const isIncomplete = number === INCOMPLETE_SALE;
  const { accountId, name } = storeAccounts.find((account) => account.channel === channel)!;
  return {
    channel,
    accountId,
    accountName: name,
    orderId: String(number),
    number,
    date: daysAgo(days),
    customer: customer || FINAL_CONSUMER_RECIPIENT.destinatary,
    total,
    currency: 'ARS',
    refunded: false,
    missing: isIncomplete ? ['Falta el DNI o el CUIT'] : [],
    invoiceData: {
      invoiceType,
      destinatary: customer || FINAL_CONSUMER_RECIPIENT.destinatary,
      destinataryDocumentType: customer ? DNI_DOCUMENT_TYPE : FINAL_CONSUMER_DOCUMENT_TYPE,
      destinataryDocument: customer ? (isIncomplete ? '' : `0000001${index}`) : FINAL_CONSUMER_RECIPIENT.destinataryDocument,
      destinataryVatCondition: FINAL_CONSUMER,
      items: [{ description, units: 1, unitValue: total, iva: invoiceType === InvoiceTypes.C ? 0 : VAT }],
    },
  };
});

export const createSaleInvoice = ({ channel, accountId, orderId, number, invoiceData }: DemoSale) => ({
  ...invoiceData!,
  destinataryAddress: '',
  saleOrder: { channel, accountId, orderId, number },
  origin: channel,
});

interface CuitSample {
  id: number;
  fullname: string;
  /** Sin categoría es responsable inscripto */
  category?: MonotributoCategory;
  /** Lo facturado en los meses anteriores: la parte del tope de su categoría o, sin ella, el importe */
  history: number;
  invoices: InvoiceSample[];
  recurring?: RecurringSample[];
  hasSales?: boolean;
  /** La última factura quedó sin respuesta de ARCA */
  hasPending?: boolean;
  design?: Partial<InvoiceDesign>;
  /** Días hasta el vencimiento del IVA */
  vatDueIn?: number;
  /** El IVA de las compras del mes que vence, si ya se cargó */
  purchaseVat?: number;
}

const createCuit = ({ id, fullname, category, history, invoices: samples, recurring = [], hasSales, hasPending, design = {}, vatDueIn = 8, purchaseVat }: CuitSample): DemoCuit => {
  const cuitId = `demo-${id}`;
  const sales = hasSales ? createSales(category ? InvoiceTypes.C : InvoiceTypes.B) : [];
  const invoicedSales = sales.slice(sales.length - INVOICED_SALES).map((sale, index): Omit<DemoInvoice, 'number'> => ({
    ...createSaleInvoice(sale),
    _id: `${cuitId}-sale-${index}`,
    date: sale.date,
    status: StatusTypes.PROCESSED,
    cae: DEMO_CAE,
    version: 'v2',
  }));
  const ownInvoices = createInvoices(cuitId, samples);
  if (hasPending) Object.assign(ownInvoices[0], { status: StatusTypes.PENDING, cae: undefined });
  const catalog = createCatalog(ownInvoices);
  const invoices = numberInvoices([...invoicedSales, ...ownInvoices]);
  return {
    account: {
      id: cuitId,
      fullname,
      cuit: `30-0000000${id}-0`,
      address: 'Calle Ejemplo 123, Córdoba',
      registerType: category ? RegisterTypes.MONOTRIBUTO : RegisterTypes.RESPONSABLE_INSCRIPTO,
      monotributoCategory: category,
      monotributoAlerts: [80, 100],
      salePoint: '00003',
      initAct: '2020-01-01T00:00:00.000Z',
      vat: VAT,
      staticVat: true,
      delegated: true,
    },
    invoices,
    balances: [
      ...createHistory(category ? monotributoLimits[category] * history : history),
      ...invoices.filter(({ status }) => status === StatusTypes.PROCESSED).map((invoice) => ({ date: invoice.date, amount: getTotal(invoice) })),
    ],
    vatDueDate: daysAgo(-vatDueIn),
    purchaseVat: purchaseVat === undefined ? null : { amount: purchaseVat, source: 'ARCA', updatedAt: daysAgo(0), complete: true },
    salesAccounts: hasSales ? storeAccounts : [],
    sales,
    design,
    ...catalog,
    ...createRecurring(cuitId, recurring, ownInvoices, catalog),
  };
};

const storeDesign: Partial<InvoiceDesign> = {
  tradeName: 'Tienda Ejemplo',
  phone: '351 000-0000',
  email: 'hola@example.com',
  website: '@tienda.ejemplo',
  footerNote: '¡Gracias por tu compra!',
};

const { A, B } = InvoiceTypes;

const samples: Record<DemoProfile, CuitSample[]> = {
  accountant: [
    {
      id: 1, fullname: 'Almacén Ejemplo', category: 'D', history: 0.72,
      invoices: [
        ['Cliente de ejemplo 1', 'Mercadería', 48200],
        ['Cliente de ejemplo 2', 'Mercadería', 31500],
        ['Cliente de ejemplo 3', 'Mercadería', 27900],
        ['Cliente de ejemplo 4', 'Mercadería', 55400],
      ],
    },
    {
      id: 2, fullname: 'Consultora Ejemplo S.R.L.', history: 68400000, vatDueIn: 3, recurring: [[0, false], [2, false]],
      invoices: [
        ['Empresa de ejemplo 1', 'Consultoría mensual', 1450000, A],
        ['Empresa de ejemplo 2', 'Capacitación', 680000, A],
        ['Empresa de ejemplo 3', 'Consultoría mensual', 1210000, A],
        ['Cliente de ejemplo 5', 'Curso en línea', 96000, B],
      ],
    },
    {
      id: 3, fullname: 'Diseño Ejemplo', category: 'B', history: 1.01, recurring: [[1, true], [2, true]],
      invoices: [
        ['Cliente de ejemplo 6', 'Diseño de logo', 320000],
        ['Cliente de ejemplo 7', 'Abono mensual', 185000],
        ['Cliente de ejemplo 8', 'Abono mensual', 185000],
      ],
    },
    {
      id: 4, fullname: 'Estudio Ejemplo S.A.', history: 92500000, vatDueIn: 5, purchaseVat: 742000,
      invoices: [
        ['Empresa de ejemplo 4', 'Honorarios del mes', 1800000, A],
        ['Empresa de ejemplo 5', 'Asesoramiento', 950000, A],
        ['Cliente de ejemplo 9', 'Consulta', 120000, B],
        ['Cliente de ejemplo 10', 'Consulta', 120000, B],
      ],
    },
    {
      id: 5, fullname: 'Instituto Ejemplo', category: 'E', history: 0.61, hasPending: true,
      invoices: [
        ['Alumno de ejemplo 1', 'Cuota mensual', 45000],
        ['Alumno de ejemplo 2', 'Cuota mensual', 45000],
        ['Alumno de ejemplo 3', 'Cuota mensual', 45000],
        ['Alumno de ejemplo 4', 'Matrícula', 60000],
      ],
    },
    {
      id: 6, fullname: 'Tienda Ejemplo', category: 'C', history: 0.8, hasSales: true, design: storeDesign,
      invoices: [
        ['Cliente de ejemplo 11', 'Remera lisa', 24500],
        ['Cliente de ejemplo 12', 'Mochila urbana', 38900],
      ],
    },
  ],
  business: [
    {
      id: 6, fullname: 'Tienda Ejemplo S.R.L.', history: 54300000, recurring: [[0, false]], hasSales: true, design: storeDesign,
      invoices: [
        ['Empresa de ejemplo 1', 'Compra mayorista', 845000, A],
        ['Cliente de ejemplo 1', 'Remera lisa', 24500, B],
        ['Cliente de ejemplo 2', 'Mochila urbana', 38900, B],
        ['Empresa de ejemplo 2', 'Uniformes', 1260000, A],
        ['Cliente de ejemplo 3', 'Taza de cerámica', 17300, B],
      ],
    },
  ],
  monotributo: [
    {
      id: 3, fullname: 'Persona de Ejemplo', category: 'B', history: 0.82, recurring: [[0, false], [1, true]],
      invoices: [
        ['Cliente de ejemplo 1', 'Abono mensual', 185000],
        ['Cliente de ejemplo 2', 'Abono mensual', 185000],
        ['Cliente de ejemplo 3', 'Diseño de logo', 320000],
        ['Cliente de ejemplo 4', 'Clase particular', 22000],
        ['Cliente de ejemplo 5', 'Clase particular', 22000],
        ['Cliente de ejemplo 6', 'Folletos', 96000],
      ],
    },
  ],
};

export const createDemoCuits = (profile: DemoProfile) => samples[profile].map(createCuit);

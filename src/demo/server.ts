import { AxiosError, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { v4 as uuid } from 'uuid';
import StatusTypes from '../class/Invoice/types/StatusTypes';
import { salesChannelNames, salesChannels } from '../class/Invoice/types/SalesChannels';
import {
  createDemoCuits, createSaleInvoice, DEMO_CAE, DemoCuit, DemoInvoice, DemoSale, getTotal, isSameCustomer, isSameProduct, saveToCatalog,
} from './data';
import type { InvoiceBatch } from '../requests/batchRequests';
import type { Customer, Product } from '../requests/catalogRequests';
import { RegisterTypes } from '../class/Profile/types/RegisterTypes';
import { getArgentineToday } from '../utils/utils';
import { getProductIva } from '../utils/invoiceVat';
import { demoProfile } from './session';

// Responde lo mismo que el backend, con datos en memoria: al recargar la página vuelven a ser los iniciales.
// Lo que no está en `routes` responde con un error. Nada llega a la red

const PAGE_SIZE = 10;
const DELAY = 150;
// Las que se emiten entre dos consultas del avance
const INVOICES_PER_POLL = 4;
const DAY = 24 * 60 * 60 * 1000;
const SAMPLE_PDF = '/factura_ejemplo.pdf';

const cuits = createDemoCuits(demoProfile!);

class DemoError extends Error {}

interface DemoRequest {
  cuit: DemoCuit;
  /** Los grupos de la ruta, después del CUIT */
  path: string[];
  query: Record<string, string | number | undefined>;
  body: any;
}

const getNextNumber = ({ invoices }: DemoCuit, invoiceType: string) =>
  Math.max(0, ...invoices.filter((invoice) => invoice.invoiceType === invoiceType).map(({ number }) => number)) + 1;

const isCredit = ({ invoiceType }: DemoInvoice) => invoiceType.startsWith('NOTA');

const getCredited = ({ invoices }: DemoCuit, { number, invoiceType }: DemoInvoice) => invoices
  .filter((note) => note.invoiceType === `NOTA_CREDITO_${invoiceType}` && note.asociatedInvoice === number)
  .reduce((total, note) => total + getTotal(note), 0);

const withCredits = (cuit: DemoCuit, invoice: DemoInvoice) => {
  const creditedAmount = getCredited(cuit, invoice);
  return creditedAmount ? { ...invoice, creditedAmount, annulled: creditedAmount >= getTotal(invoice) } : invoice;
};

const checkCreditNote = (cuit: DemoCuit, note: DemoInvoice) => {
  const invoice = cuit.invoices.find(({ number, invoiceType }) =>
    number === note.asociatedInvoice && note.invoiceType === `NOTA_CREDITO_${invoiceType}`);
  if (invoice && getCredited(cuit, invoice) + getTotal(note) > getTotal(invoice)) {
    throw new DemoError('La nota de crédito no puede superar lo que queda de la factura');
  }
};

const addBalance = (cuit: DemoCuit, invoice: DemoInvoice) => {
  const total = getTotal(invoice);
  cuit.balances.push({ date: invoice.date, amount: isCredit(invoice) ? -total : total });
};

const addInvoice = (cuit: DemoCuit, data: Partial<DemoInvoice>) => {
  const invoice = {
    ...data,
    _id: uuid(),
    number: getNextNumber(cuit, data.invoiceType!),
    status: StatusTypes.PROCESSED,
    cae: DEMO_CAE,
    mailTo: undefined,
  } as DemoInvoice;
  cuit.invoices.unshift(invoice);
  addBalance(cuit, invoice);
};

const isThisMonth = ({ date }: DemoInvoice) => date.slice(0, 7) === getArgentineToday().toISOString().slice(0, 7);

const getMonthVat = ({ invoices }: DemoCuit) => invoices
  .filter((invoice) => invoice.status === StatusTypes.PROCESSED && isThisMonth(invoice))
  .reduce((total, invoice) => {
    const vat = invoice.items.reduce((sum, item) => sum + getProductIva(item), 0);
    return total + (isCredit(invoice) ? -vat : vat);
  }, 0);

const getOverview = () => cuits.map((cuit) => ({
  ...cuit.account,
  billed: cuit.balances.reduce((total, { amount }) => total + amount, 0),
  monthVat: cuit.account.registerType === RegisterTypes.RESPONSABLE_INSCRIPTO ? getMonthVat(cuit) : null,
  pendingInvoices: cuit.invoices.filter(({ status }) => status === StatusTypes.PENDING).length,
  rejectedInvoices: 0,
  certificateExpiresAt: null,
  delegationPending: false,
}));

const findInvoices = (cuit: DemoCuit, filter: string, status: string) => {
  const invoices = cuit.invoices.filter((invoice) => !status || invoice.status === status);
  const text = filter.trim().toLowerCase();
  if (!text) return invoices;
  return invoices.filter(({ number, destinatary, destinataryDocument }) =>
    String(number) === text || destinatary.toLowerCase().includes(text) || destinataryDocument.includes(text));
};

const getSaleInvoice = ({ invoices }: DemoCuit, sale: DemoSale) => invoices.find(({ saleOrder }) =>
  saleOrder?.channel === sale.channel && saleOrder.accountId === sale.accountId && saleOrder.orderId === sale.orderId);

const getSales = (cuit: DemoCuit, days: number) => cuit.sales
  .filter(({ date }) => Date.now() - new Date(date).getTime() < (days + 1) * DAY)
  .map((sale) => {
    const invoice = getSaleInvoice(cuit, sale);
    return { ...sale, status: invoice ? 'INVOICED' : 'NOT_INVOICED', invoice: invoice && withCredits(cuit, invoice) };
  });

const toDay = (date: Date) => new Date(date.toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' })).toISOString();

interface DemoBatch {
  summary: InvoiceBatch;
  pending: { label: string; issue: () => void }[];
}

const batches = new Map<DemoCuit, DemoBatch>();

const finishBatch = ({ summary, pending }: DemoBatch, status: InvoiceBatch['status']) => Object.assign(summary, {
  status, active: false, skipped: pending.length, skippedLabels: pending.map(({ label }) => label),
});

const issueSale = (cuit: DemoCuit, key: Pick<DemoSale, 'channel' | 'accountId' | 'orderId'>) => {
  const sale = cuit.sales.find((item) => item.channel === key.channel && item.accountId === key.accountId && item.orderId === key.orderId);
  if (!sale || getSaleInvoice(cuit, sale)) throw new DemoError('Esta venta ya tiene una factura');
  addInvoice(cuit, { ...createSaleInvoice(sale), date: toDay(new Date()), version: 'v2' });
};

const createBatch = (cuit: DemoCuit, { source, invoices = [], sales = [], saveToCatalog: isCatalogSaved }: any) => {
  if (batches.get(cuit)?.summary.active) {
    throw new DemoError('Ya hay una carga en curso para este CUIT. Esperá a que termine o detenela.');
  }
  const today = toDay(new Date());
  const pending: DemoBatch['pending'] = source === 'SALES'
    ? sales.map((sale: DemoSale) => ({ label: `${salesChannelNames[sale.channel]} #${sale.number}`, issue: () => issueSale(cuit, sale) }))
    : invoices
      .map(({ row, ...invoice }: any) => ({ row, invoice: { ...invoice, date: invoice.date ?? today, version: 'v2' } }))
      .sort((previous: any, next: any) => previous.invoice.date.localeCompare(next.invoice.date))
      .map(({ row, invoice }: any) => ({
        label: `Fila ${row}`,
        issue: () => {
          addInvoice(cuit, invoice);
          if (isCatalogSaved) saveToCatalog(cuit, invoice);
        },
      }));
  const summary: InvoiceBatch = {
    id: uuid(), source, status: 'RUNNING', active: true, stopRequested: false, verifying: false,
    total: pending.length, issued: 0, failed: 0, skipped: 0, failures: [], skippedLabels: [],
  };
  batches.set(cuit, { summary, pending });
  return summary;
};

const advanceBatch = (cuit: DemoCuit) => {
  const batch = batches.get(cuit);
  if (!batch) return null;
  const { summary, pending } = batch;
  if (!summary.active) return summary;
  pending.splice(0, INVOICES_PER_POLL).forEach(({ label, issue }) => {
    try {
      issue();
      summary.issued += 1;
    } catch (err) {
      summary.failed += 1;
      summary.failures.push({ label, reason: (err as Error).message });
    }
  });
  if (!pending.length) finishBatch(batch, 'FINISHED');
  return summary;
};

const sortByName = <T extends { name: string }>(items: T[]) => [...items].sort((previous, next) => previous.name.localeCompare(next.name, 'es'));

// Las rutas de los clientes o de los productos
const createCatalogRoutes = <T extends { id: string; name: string }>(
  type: string, getItems: (cuit: DemoCuit) => T[], isSame: (item: T, other: T) => boolean, duplicated: string,
): Route[] => {
  const checkDuplicated = (items: T[], item: T) => {
    if (items.some((other) => other.id !== item.id && isSame(other, item))) throw new DemoError(duplicated);
  };
  return [
    ['get', new RegExp(`^/${type}$`), ({ cuit }) => sortByName(getItems(cuit))],
    ['post', new RegExp(`^/${type}$`), ({ cuit, body }) => {
      const item = { ...body, id: uuid() };
      checkDuplicated(getItems(cuit), item);
      getItems(cuit).push(item);
      return item;
    }],
    ['put', new RegExp(`^/${type}/([^/]+)$`), ({ cuit, path: [id], body }) => {
      const item = { ...body, id };
      checkDuplicated(getItems(cuit), item);
      return Object.assign(getItems(cuit).find((other) => other.id === id)!, item);
    }],
    ['delete', new RegExp(`^/${type}/([^/]+)$`), ({ cuit, path: [id] }) => {
      const items = getItems(cuit);
      items.splice(items.findIndex((item) => item.id === id), 1);
      return {};
    }],
  ];
};

type Route = [method: string, path: RegExp, answer: (request: DemoRequest) => unknown];

// Las rutas de un CUIT, sin /organizations/:organization/cuits/:id
const routes: Route[] = [
  ['get', /^$/, ({ cuit }) => cuit.account],
  ['put', /^$/, ({ cuit, body }) => Object.assign(cuit.account, body, { id: cuit.account.id, cuit: cuit.account.cuit })],
  ['put', /^\/monotributoAlerts$/, ({ cuit, body }) => {
    const alerts: number[] = [...new Set<number>(body.monotributoAlerts)].sort((previous, next) => previous - next);
    return Object.assign(cuit.account, { monotributoAlerts: alerts });
  }],
  ['get', /^\/login$/, () => ({ expirationTime: new Date(Date.now() + DAY).toISOString() })],
  ['get', /^\/invoiceNumber$/, ({ cuit, query }) => ({ nextInvoiceNumber: getNextNumber(cuit, String(query.invoiceType)) })],
  ['get', /^\/invoices$/, ({ cuit, query }) => {
    const found = findInvoices(cuit, String(query.filter ?? ''), String(query.status ?? ''));
    const skip = Number(query.skip) || 0;
    return { invoices: found.slice(skip, skip + PAGE_SIZE).map((invoice) => withCredits(cuit, invoice)), count: found.length };
  }],
  ['post', /^\/invoices$/, ({ cuit, body: { invoiceData, saveToCatalog: isCatalogSaved, customerId } }) => {
    if (isCredit(invoiceData)) checkCreditNote(cuit, invoiceData);
    addInvoice(cuit, invoiceData);
    if (isCatalogSaved) saveToCatalog(cuit, invoiceData, invoiceData.mailTo, customerId);
    return {
      message: 'Factura creada con éxito',
      mailError: invoiceData.mailTo ? 'La factura se agregó, pero en la cuenta de ejemplo no se envían correos.' : undefined,
    };
  }],
  // Acá AFIP siempre la había emitido
  ['post', /^\/invoices\/([^/]+)\/verification$/, ({ cuit, path: [id] }) => {
    const invoice = cuit.invoices.find(({ _id }) => _id === id)!;
    if (invoice.status === StatusTypes.PENDING) {
      Object.assign(invoice, { status: StatusTypes.PROCESSED, cae: DEMO_CAE });
      addBalance(cuit, invoice);
    }
    return { status: invoice.status, cae: invoice.cae };
  }],
  // El PDF lo genera el backend: acá es siempre el mismo comprobante de ejemplo
  ['get', /^\/invoices\/[^/]+\/pdf$/, async () => (await fetch(SAMPLE_PDF)).blob()],
  ['post', /^\/invoices\/[^/]+\/email$/, () => { throw new DemoError('En la cuenta de ejemplo no se envían correos.'); }],
  ['get', /^\/balances$/, ({ cuit }) => cuit.balances],
  ['post', /^\/balances$/, ({ cuit, body }) => {
    const lastYear = new Date();
    lastYear.setFullYear(lastYear.getFullYear() - 1);
    cuit.balances.push(...body.balances.filter(({ date }: { date: string }) => new Date(date) >= lastYear));
    return { message: 'Facturación importada correctamente' };
  }],
  ['get', /^\/integrations$/, ({ cuit }) => ({
    channels: salesChannels.map((channel) => ({
      channel, available: true, accounts: cuit.salesAccounts.filter((account) => account.channel === channel),
    })),
  })],
  ['get', /^\/sales$/, ({ cuit, query }) => ({ accounts: cuit.salesAccounts, sales: getSales(cuit, Number(query.days)), errors: [] })],
  ['post', /^\/invoiceBatches$/, ({ cuit, body }) => ({ batch: createBatch(cuit, body) })],
  // Avanza al consultarla, que es cuando se ve
  ['get', /^\/invoiceBatches\/current$/, ({ cuit }) => ({ batch: advanceBatch(cuit) })],
  ['post', /^\/invoiceBatches\/[^/]+\/stop$/, ({ cuit }) => {
    const batch = batches.get(cuit);
    if (batch?.summary.active) finishBatch(batch, 'STOPPED');
    return { batch: batch?.summary ?? null };
  }],
  ['post', /^\/invoiceBatches\/[^/]+\/dismissal$/, ({ cuit }) => { batches.delete(cuit); return {}; }],
  ['get', /^\/invoiceDesign$/, ({ cuit }) => cuit.design],
  ['put', /^\/invoiceDesign$/, ({ cuit, body }) => { cuit.design = body; return body; }],
  ...createCatalogRoutes<Customer>('customers', ({ customers }) => customers, isSameCustomer, 'Ya tenés un cliente con ese documento'),
  ...createCatalogRoutes<Product>('products', ({ products }) => products, isSameProduct, 'Ya tenés un producto con ese nombre'),
];

const session = {
  user: { id: 'demo', name: 'Cuenta de ejemplo', email: 'ejemplo@example.com', organization: 'demo', role: 'admin' },
  token: 'demo',
  paymentRequired: false,
  hasSubscription: false,
  payerEmail: '',
  maxCuits: cuits.length,
};

const getAnswer = async ({ method = 'get', url = '', params = {}, data }: InternalAxiosRequestConfig) => {
  if (method === 'get' && url === '/users') return session;
  if (method === 'get' && /\/overview$/.test(url)) return getOverview();
  const [, cuitId, path] = url.match(/^\/organizations\/[^/]+\/cuits(?:\/([^/]+)(.*))?$/) || [];
  if (method === 'get' && /\/cuits$/.test(url)) return cuits.map(({ account }) => account);
  const cuit = cuits.find(({ account }) => account.id === cuitId);
  if (cuit) {
    for (const [routeMethod, pattern, answer] of routes) {
      const match = routeMethod === method && path.match(pattern);
      if (match) return answer({ cuit, path: match.slice(1), query: params, body: data ? JSON.parse(data) : undefined });
    }
  }
  throw new DemoError('Esto no está disponible en la cuenta de ejemplo. Creá tu cuenta gratis para usarlo.');
};

export const demoAdapter = async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
  await new Promise((resolve) => { setTimeout(resolve, DELAY); });
  const respond = (status: number, data: unknown): AxiosResponse => ({ data, status, statusText: '', headers: {}, config });
  try {
    const answer = await getAnswer(config);
    // Una copia: el store congela lo que recibe, y estos datos cambian
    return respond(200, answer instanceof Blob ? answer : JSON.parse(JSON.stringify(answer)));
  } catch (err) {
    if (!(err instanceof DemoError)) console.error(err);
    const message = err instanceof DemoError ? err.message : 'No se pudo completar la acción. Volvé a intentarlo.';
    throw new AxiosError(message, AxiosError.ERR_BAD_REQUEST, config, null, respond(400, { message }));
  }
};

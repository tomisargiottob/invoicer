import { SalesChannel, salesChannelNames } from './SalesChannels';

// Cómo se hizo la factura. Si sale de una venta, el origen es el canal.
// Los mismos valores que usa el backend (constants/invoiceOrigins.js)
export type InvoiceOrigin = 'MANUAL' | 'SPREADSHEET' | 'RECURRING' | SalesChannel;

export const invoiceOriginNames: Record<InvoiceOrigin, string> = {
  MANUAL: 'Manual',
  SPREADSHEET: 'Carga masiva',
  RECURRING: 'Recurrente',
  mercadopago: salesChannelNames.mercadopago,
  mercadolibre: salesChannelNames.mercadolibre,
  tiendanube: salesChannelNames.tiendanube,
};

export const invoiceOrigins = Object.keys(invoiceOriginNames) as InvoiceOrigin[];

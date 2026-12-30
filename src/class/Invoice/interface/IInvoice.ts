import StatusTypes from '../types/StatusTypes';
import InvoiceTypes from '../types/InvoiceTypes';
import { SalesChannel } from '../types/SalesChannels';
import type { CuitAccountInput } from '../../../store/CuitSlice';

export interface InvoiceItem {
  id?: number
  description?: string,
  units?: number,
  iva?: number | string,
  unitValue?: number
  // Solo en las facturas recurrentes: el producto del que se toma el precio en cada fecha
  product?: string
}

export enum ItemProps {
  UNITARIO = 'unitValue',
  IVA = 'iva',
  UNIDADES = 'units',
  DESCRIPCION = 'description'
}

// Los datos del CUIT al emitir el comprobante. Falta en los que se emitieron antes de editarlo por primera vez
export type InvoiceIssuer = Partial<Pick<CuitAccountInput, 'fullname' | 'address' | 'registerType' | 'salePoint' | 'initAct' | 'vat'>>

// Venta de la que sale la factura. En Mercado Libre, orderId es el carrito si la compra tiene uno.
// En Mercado Pago es el cobro
export interface SaleOrder {
  channel: SalesChannel
  accountId: string
  orderId: string
  number: number
  // Cobros de Mercado Pago de la venta. Se envían al facturar, para no facturar el mismo cobro desde dos canales
  paymentIds?: string[]
}

export type IInvoiceV1 = {
  readonly _id?: string;
  readonly number: number;
  readonly date: Date;
  readonly invoiceType: InvoiceTypes;
  readonly destinatary: string;
  readonly destinataryDocumentType: string;
  readonly destinataryDocument: string;
  readonly description: string,
  readonly units: number,
  readonly unitValue: number
  readonly total: number
  readonly status: StatusTypes;
  readonly reason?: string;
  readonly cae?: string;
  readonly asociatedInvoice?: number;
  readonly version: 'v1'
}

export type IInvoiceV2 = {
  readonly _id?: string;
  readonly number: number;
  readonly date: Date;
  readonly invoiceType: InvoiceTypes;
  readonly destinatary: string;
  readonly destinataryDocumentType: string;
  readonly destinataryDocument: string;
  readonly destinataryAddress: string;
  readonly destinataryVatCondition?: number;
  readonly items: InvoiceItem[]
  readonly startDate?: Date
  readonly endDate?: Date
  readonly status: StatusTypes;
  readonly reason?: string;
  readonly cae?: string;
  readonly asociatedInvoice?: number;
  readonly asociatedSalePoint?: string;
  readonly saleOrder?: SaleOrder;
  readonly mailTo?: string;
  readonly version: 'v2'
}

type IInvoice = IInvoiceV2 | IInvoiceV1

export default IInvoice;

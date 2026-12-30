import { v4 as uuidv4 } from 'uuid';
import StatusTypes from './types/StatusTypes';
import { InvoiceOrigin } from './types/InvoiceOrigins';
import InvoiceTypes from './types/InvoiceTypes';
import { isVatConditionAllowed } from './types/VatConditions';
import IInvoice, { IInvoiceV2, InvoiceIssuer, InvoiceItem, SaleOrder } from './interface/IInvoice';
import ValidationException from './Exceptions/ValidationException';

class Invoice {
  public _id?: string;

  public number: number;

  public date: Date;

  public invoiceType: InvoiceTypes;

  public destinatary: string;

  public destinataryDocumentType: string;

  public destinataryDocument: string;

  public destinataryAddress: string;

  public destinataryVatCondition?: number;

  public items: InvoiceItem[]

  public startDate?: Date

  public endDate?: Date

  public status: StatusTypes;

  public reason: string;

  public cae: string;

  public caeExpirationDate?: string

  public asociatedInvoice?: number

  // Punto de venta de esa factura. Si falta, es el mismo de la nota de crédito
  public asociatedSalePoint?: string

  // Lo guarda el servidor
  public issuer?: InvoiceIssuer

  // Los calcula el servidor. Lo acreditado con notas de crédito, y si con eso la factura quedó anulada
  public creditedAmount?: number

  public annulled?: boolean

  public saleOrder?: SaleOrder

  // Lo pone el servidor. Falta en las facturas anteriores a este dato que no salieron de una venta
  public origin?: InvoiceOrigin

  // Último correo al que se envió y cuándo
  public mailTo?: string

  public mailSentAt?: string

  public version: string

  constructor(invoiceData: IInvoice) {
    const errors = Invoice.validate(invoiceData);
    
    if (errors.length > 0) throw new ValidationException(errors);

    const {
      _id,
      number,
      date,
      invoiceType,
      destinatary,
      destinataryDocumentType,
      destinataryDocument,
      destinataryAddress,
      destinataryVatCondition,
      items,
      status,
      reason,
      cae,
      startDate,
      endDate,
      asociatedInvoice,
      asociatedSalePoint,
      saleOrder,
      mailTo,
      version
    } = invoiceData as IInvoiceV2
    
    this._id = _id || uuidv4();
    this.number = number;
    this.date = date;
    this.invoiceType = invoiceType;
    this.destinatary = destinatary;
    this.destinataryDocumentType = destinataryDocumentType;
    this.destinataryDocument = destinataryDocument;
    this.destinataryAddress = destinataryAddress;
    this.destinataryVatCondition = destinataryVatCondition;
    this.items = items;
    this.startDate = startDate,
    this.endDate = endDate;
    this.status = status;
    this.reason = reason || '';
    this.cae = cae || '';
    this.asociatedInvoice= asociatedInvoice;
    this.asociatedSalePoint = asociatedSalePoint;
    this.saleOrder = saleOrder;
    this.mailTo = mailTo;
    this.version = version || 'v2'
  }

  public static validate(invoiceData: IInvoice) {
    const errors = [];
    if(invoiceData.version === 'v1') {
      errors.push('Las facturas V1 ya no son compatibles.')
      return errors
    }
    const {number, date, destinatary, destinataryDocument, destinataryDocumentType, destinataryVatCondition, invoiceType, items} = invoiceData
    if (!number) errors.push('La factura debe tener un número.');
    if (!date) errors.push('La factura debe tener una fecha.');
    if (!destinatary) errors.push('Ingresá el destinatario.');
    if (!destinataryDocumentType || destinataryDocumentType === 'undefined')
      errors.push('Elegí el tipo de documento del destinatario.');
    if (!RegExp(/[0-9]+/g).test(destinataryDocument))
      errors.push(
        'Ingresá un documento válido, sin guiones en caso de CUIL o CUIT.'
      );
    if (!destinataryVatCondition) {
      errors.push('Elegí la condición frente al IVA del destinatario.');
    } else if (!isVatConditionAllowed(destinataryVatCondition, invoiceType)) {
      errors.push('Elegí una condición frente al IVA que corresponda al tipo de factura.');
    }
    for(const item of items) {
      if (!item.description) {
        errors.push('Cada ítem debe tener una descripción.');
      }
      if (item.iva === undefined) {
        errors.push('Cada ítem debe tener un IVA.');
      }
      if (!item.unitValue) {
        errors.push('Cada ítem debe tener un valor unitario.');
      }
      if (!item.units) {
        errors.push('Cada ítem debe tener una cantidad de unidades.');
      }
    }

    return errors;
  }
}

export default Invoice;

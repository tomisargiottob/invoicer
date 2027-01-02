import Invoice from '../../class/Invoice/Invoice';
import { CUIT_DOCUMENT_TYPE, DNI_DOCUMENT_TYPE, FINAL_CONSUMER_DOCUMENT_TYPE, FINAL_CONSUMER_RECIPIENT } from '../../class/Invoice/types/DocumentTypes';
import { invoiceTypesByRegister } from '../../class/Profile/types/RegisterTypes';
import type { InvoiceDraft } from '../../requests/salesRequests';
import type { CuitAccount } from '../../store/CuitSlice';

/** Lo que recibe Nueva factura para mostrar datos ya cargados */
export interface NewInvoiceState {
  draft?: InvoiceDraft;
  /** Nombre del cliente que no tiene documento */
  unidentifiedName?: string;
  missing?: string[];
}

// Los datos de una factura para emitir otra igual. No lleva el correo: se le enviaría al cliente sin que lo pidan
export const duplicateInvoice = (invoice: Invoice, { registerType }: Pick<CuitAccount, 'registerType'>): NewInvoiceState => {
  const { invoiceType, destinatary, destinataryDocumentType, destinataryDocument, destinataryVatCondition, items } = invoice;
  const isFinalConsumer = destinataryDocumentType === FINAL_CONSUMER_DOCUMENT_TYPE;
  return {
    draft: {
      // El CUIT pudo cambiar de condición: en ese caso hay que volver a elegirlo
      invoiceType: invoiceTypesByRegister[registerType].includes(invoiceType) ? invoiceType : undefined,
      destinatary: isFinalConsumer ? '' : destinatary,
      destinataryDocument: isFinalConsumer ? '' : destinataryDocument,
      destinataryDocumentType: isFinalConsumer || destinataryDocumentType === DNI_DOCUMENT_TYPE ? destinataryDocumentType : CUIT_DOCUMENT_TYPE,
      destinataryVatCondition,
      items: items.map(({ description, units, iva, unitValue }) => ({ description, units, iva, unitValue })),
    },
    unidentifiedName: isFinalConsumer && destinatary !== FINAL_CONSUMER_RECIPIENT.destinatary ? destinatary : undefined,
  };
};

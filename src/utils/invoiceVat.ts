import { InvoiceItem } from '../class/Invoice/interface/IInvoice';

// El precio unitario incluye IVA, igual que en el cálculo que el servidor envía a AFIP.
// Exento, No gravado y cualquier otro valor no numérico no tienen alícuota
export const getProductIva = (item: InvoiceItem) => {
  const rate = Number(item.iva) || 0;
  return Math.round((item.units! * item.unitValue! * rate / (100 + rate)) * 100) / 100;
};

import Invoice from '../../class/Invoice/Invoice';
import InvoiceV1 from '../../class/Invoice/InvoiceV1';
import { InvoiceItem } from '../../class/Invoice/interface/IInvoice';
import { getProductIva } from '../../components/PdfDownload/PdfDownloadV2';
import { formatCurrency } from '../../utils/utils';

const getItemTotal = (item: InvoiceItem) => Number(item.units) * Number(item.unitValue);

// Las facturas v1 tienen un solo ítem, guardado en la propia factura
const getItems = (invoice: Invoice | InvoiceV1): InvoiceItem[] => {
  if (invoice.version !== 'v1') return (invoice as Invoice).items;
  const { description, units, unitValue } = invoice as InvoiceV1;
  return [{ description, units, unitValue }];
};

export const getInvoiceTotal = (invoice: Invoice | InvoiceV1) =>
  invoice.version === 'v1'
    ? Number((invoice as InvoiceV1).total)
    : getItems(invoice).reduce((total, item) => total + getItemTotal(item), 0);

const formatVatRate = (iva: InvoiceItem['iva']) =>
  isNaN(Number(iva)) ? iva : `${Number(iva).toLocaleString('es-AR')}%`;

const InvoiceItems = ({ invoice }: { invoice: Invoice | InvoiceV1 }) => {
  const items = getItems(invoice);
  // Los comprobantes C no discriminan IVA y las facturas v1 no lo guardan por ítem
  const showVat = invoice.version !== 'v1' && !invoice.invoiceType.endsWith('C');

  const sumItems = (iva: string) => items
    .filter((item) => String(item.iva).toLowerCase() === iva)
    .reduce((total, item) => total + getItemTotal(item), 0);

  const total = getInvoiceTotal(invoice);
  const vat = items.reduce((sum, item) => sum + getProductIva(item), 0);
  const exempt = sumItems('exento');
  const notTaxed = sumItems('no gravado');

  return (
    <>
      <table className="view-invoice-items">
        <thead>
          <tr>
            <th scope="col">Descripción</th>
            <th scope="col">Unidades</th>
            <th scope="col">Valor unitario</th>
            {showVat && <th scope="col">Alícuota</th>}
            {showVat && <th scope="col">IVA</th>}
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <tr key={index}>
              <th scope="row">{item.description}</th>
              <td data-label="Unidades">{Number(item.units).toLocaleString('es-AR')}</td>
              <td data-label="Valor unitario">{formatCurrency(Number(item.unitValue))}</td>
              {showVat && <td data-label="Alícuota">{formatVatRate(item.iva)}</td>}
              {showVat && <td data-label="IVA">{formatCurrency(getProductIva(item))}</td>}
              <td data-label="Total">{formatCurrency(getItemTotal(item))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="view-invoice-totals">
        {showVat && (
          <>
            <dt>Neto gravado</dt>
            <dd>{formatCurrency(total - vat - exempt - notTaxed)}</dd>
            {exempt > 0 && <><dt>Exento</dt><dd>{formatCurrency(exempt)}</dd></>}
            {notTaxed > 0 && <><dt>No gravado</dt><dd>{formatCurrency(notTaxed)}</dd></>}
            <dt>IVA</dt>
            <dd>{formatCurrency(vat)}</dd>
          </>
        )}
        <dt className="view-invoice-total">Total</dt>
        <dd className="view-invoice-total">{formatCurrency(total)}</dd>
      </dl>
    </>
  );
};

export default InvoiceItems;

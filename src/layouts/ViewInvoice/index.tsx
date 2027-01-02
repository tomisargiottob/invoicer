import '../../components/FormPage/index.css';
import './index.css';
import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import Invoice from '../../class/Invoice/Invoice';
import InvoiceV1 from '../../class/Invoice/InvoiceV1';
import { invoiceOriginNames } from '../../class/Invoice/types/InvoiceOrigins';
import StatusTypes from '../../class/Invoice/types/StatusTypes';
import { invoiceTypeLabel } from '../../class/Invoice/types/InvoiceTypes';
import { DNI_DOCUMENT_TYPE, FINAL_CONSUMER_DOCUMENT_TYPE } from '../../class/Invoice/types/DocumentTypes';
import { vatConditionLabel } from '../../class/Invoice/types/VatConditions';
import StatusLabel from '../../components/StatusLabel';
import PrintInvoiceButton, { isPrintable } from '../../components/PdfDownload/PrintInvoiceButton';
import { useAppSelector } from '../../store/store';
import { convertDateToDDMMAAAASeparated, formatCurrency } from '../../utils/utils';
import InvoiceItems, { getInvoiceTotal } from './InvoiceItems';
import SendInvoice from './SendInvoice';
import VerifyInvoice from './VerifyInvoice';

export const getDocumentLabel = ({ destinataryDocumentType, destinataryDocument }: Invoice | InvoiceV1) => {
  if (destinataryDocumentType === FINAL_CONSUMER_DOCUMENT_TYPE) return 'Sin identificar';
  return `${destinataryDocumentType === DNI_DOCUMENT_TYPE ? 'DNI' : 'CUIT'} ${destinataryDocument}`;
};

// AFIP lo devuelve como AAAAMMDD
const formatCaeExpiration = (date?: string) => date && format(parseISO(date), 'dd/MM/yyyy');

// Si el cliente pidió borrar sus datos, queda la fecha sin el correo
const formatDelivery = ({ mailTo, mailSentAt }: Invoice) => mailSentAt && [
  mailTo,
  new Date(mailSentAt).toLocaleString('es-AR', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Argentina/Buenos_Aires',
  }),
].filter(Boolean).join(' · ');

// Los datos que la factura no tiene no se muestran
export const DataList = ({ data }: { data: Array<[string, string | number | undefined]> }) => (
  <dl className="view-invoice-data">
    {data.filter(([, value]) => value).map(([label, value]) => (
      <div key={label}>
        <dt>{label}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
);

const ViewInvoice = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const cuit = useAppSelector((state) => state.cuit);
  const id = params.get('invoiceNumber');
  const invoice: Invoice | InvoiceV1 | undefined = cuit.invoices.find(({ _id }) => _id === id);

  useEffect(() => {
    // Al recargar la página se pierden las facturas cargadas
    if (!invoice) navigate('/');
  }, [invoice, navigate]);

  if (!invoice) return null;

  // Las facturas v1 no tienen estos datos y no se pueden usar como base de otra
  const invoiceV2 = invoice.version === 'v1' ? undefined : (invoice as Invoice);
  const isVerifiable = invoiceV2?.status === StatusTypes.PENDING;
  const isCreditNote = invoice.invoiceType.startsWith('NOTA');
  const formatDate = (date?: Date | string) => date && convertDateToDDMMAAAASeparated(new Date(date));

  return (
    <main className="form-page">
      <div className="form-page-content">
        <button type="button" className="form-page-back" onClick={() => navigate('/')}>
          ← Volver a facturas
        </button>
        <header className="form-page-header">
          <div>
            <h1>{invoiceTypeLabel(invoice.invoiceType)} N° {String(invoice.number).padStart(8, '0')}</h1>
            <p>{invoice.issuer?.fullname ?? cuit.fullname} · CUIT {cuit.cuit}</p>
          </div>
          <StatusLabel status={invoice.status} annulled={invoiceV2?.annulled} />
        </header>

        {invoice.status === StatusTypes.REJECTED && (
          <div className="form-page-errors view-invoice-rejection">
            <strong>AFIP rechazó este comprobante</strong>
            <p>{invoice.reason || 'No indicó el motivo.'}</p>
          </div>
        )}

        {isVerifiable && <VerifyInvoice invoiceId={invoice._id!} cuit={cuit} />}

        <section className="form-page-panel form-page-footer">
          <div>
            <span>Total</span>
            <strong>{formatCurrency(getInvoiceTotal(invoice))}</strong>
          </div>
          <div className="form-page-actions">
            {isPrintable(invoice) && invoiceV2 && <SendInvoice invoice={invoiceV2} cuit={cuit} />}
            {isPrintable(invoice) && (
              <PrintInvoiceButton className="button form-page-submit" invoice={invoice} cuit={cuit} />
            )}
            {invoice.status === StatusTypes.REJECTED && invoiceV2 && (
              <button
                type="button"
                className="button form-page-submit"
                onClick={() => navigate(`/editInvoice?invoiceNumber=${invoice._id}`)}
              >
                Generar nueva a partir de esta
              </button>
            )}
            {isPrintable(invoice) && invoiceV2 && !isCreditNote && !invoiceV2.annulled && (
              <button
                type="button"
                className="view-invoice-annul"
                onClick={() => navigate(`/editInvoice?invoiceNumber=${invoice._id}&credit=true`)}
              >
                Anular
              </button>
            )}
          </div>
        </section>

        <div className="view-invoice-summary">
          <section className="form-page-panel">
            <h2>Comprobante</h2>
            <DataList
              data={[
                ['Fecha', formatDate(invoice.date)],
                ['Origen', invoiceV2?.origin && invoiceOriginNames[invoiceV2.origin]],
                ['Punto de venta', invoice.issuer?.salePoint ?? cuit.salePoint],
                ['Período facturado desde', formatDate(invoiceV2?.startDate)],
                ['Período facturado hasta', formatDate(invoiceV2?.endDate)],
                ['CAE', invoice.cae],
                ['Vencimiento del CAE', formatCaeExpiration(invoiceV2?.caeExpirationDate)],
                ['Acreditado con notas de crédito', invoiceV2?.creditedAmount && formatCurrency(invoiceV2.creditedAmount)],
                ['Enviada por correo', invoiceV2 && formatDelivery(invoiceV2)],
              ]}
            />
          </section>
          <section className="form-page-panel">
            <h2>Destinatario</h2>
            <DataList
              data={[
                ['Nombre o razón social', invoice.destinatary],
                ['Documento', getDocumentLabel(invoice)],
                ['Condición frente al IVA', vatConditionLabel(invoiceV2?.destinataryVatCondition)],
                ['Domicilio', invoiceV2?.destinataryAddress],
              ]}
            />
          </section>
        </div>

        <section className="form-page-panel">
          <h2>Ítems</h2>
          <InvoiceItems invoice={invoice} />
        </section>
      </div>
    </main>
  );
};

export default ViewInvoice;

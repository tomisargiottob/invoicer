import { Sale, SaleStatus } from '../../requests/salesRequests';
import { salesChannelNames } from '../../class/Invoice/types/SalesChannels';
import { invoiceTypeLabel } from '../../class/Invoice/types/InvoiceTypes';
import { convertDateToDDMMAAAASeparated, formatCurrency } from '../../utils/utils';

// El color sale de las etiquetas de estado de las facturas
const statusLabels: Record<SaleStatus, { label: string, color: string }> = {
  NOT_INVOICED: { label: 'Sin facturar', color: 'PENDING' },
  INVOICED: { label: 'Facturada', color: 'PROCESSED' },
  REJECTED: { label: 'Rechazada', color: 'REJECTED' },
  PENDING: { label: 'En verificación', color: 'PROCESSING' },
  OTHER_CUIT: { label: 'Facturada con otro CUIT', color: 'PROCESSED' },
};

export const getSaleKey = ({ channel, accountId, orderId }: Pick<Sale, 'channel' | 'accountId' | 'orderId'>) => `${channel}:${accountId}:${orderId}`;
export const canBeInvoiced = ({ status }: Sale) => status === 'NOT_INVOICED' || status === 'REJECTED';
export const needsDraft = (sale: Sale) => canBeInvoiced(sale) && !sale.invoiceData;
// Lista para facturar sin que el usuario la mire antes
export const isReady = (sale: Sale) => canBeInvoiced(sale) && isComplete(sale) && !sale.review;
export const isComplete = ({ invoiceData, missing }: Sale) => Boolean(invoiceData && !missing?.length);

const getNote = (sale: Sale) => {
  const { status, refunded, review, missing = [], invoice, error } = sale;
  if (refunded && !invoice?.annulled) return 'La venta fue devuelta o cancelada. Revisá si falta emitir la nota de crédito.';
  if (status === 'PENDING') return 'Se cortó la conexión con AFIP y no sabemos si la factura se emitió.';
  const notes = canBeInvoiced(sale) ? [...(review ? [review] : []), ...missing] : [];
  if (status === 'REJECTED') notes.unshift(`AFIP rechazó la factura: ${invoice?.reason || 'no indicó el motivo'}`);
  if (needsDraft(sale)) notes.push(error || 'Buscando datos…');
  return notes.join('. ');
};

const SaleRow = ({
  sale, showAccount, selected, disabled, verifying, onToggle, onInvoice, onRetry, onView, onVerify,
}: {
  sale: Sale;
  showAccount: boolean;
  selected: boolean;
  disabled: boolean;
  verifying: boolean;
  onToggle: () => void;
  onInvoice: () => void;
  onRetry: () => void;
  onView: () => void;
  onVerify: () => void;
}) => {
  const { label, color } = statusLabels[sale.status];
  const note = getNote(sale);
  const noteId = `sales-note-${sale.channel}-${sale.accountId}-${sale.orderId}`;
  const total = sale.currency === 'ARS'
    ? formatCurrency(sale.total)
    : `${sale.currency} ${sale.total.toLocaleString('es-AR', { minimumFractionDigits: 2 })}`;

  return (
    <li className="sales-item">
      <span className="sales-item-check">
        {canBeInvoiced(sale) && (
          <input
            type="checkbox"
            aria-label={`Seleccionar la venta ${sale.number}`}
            aria-describedby={note ? noteId : undefined}
            checked={selected}
            disabled={disabled || !isComplete(sale)}
            onChange={onToggle}
          />
        )}
      </span>
      <div className="sales-item-info">
        <strong>{sale.customer || 'Sin nombre'}</strong>
        <span className="sales-hint">
          {salesChannelNames[sale.channel]} #{sale.number} · {convertDateToDDMMAAAASeparated(new Date(sale.date))}
          {showAccount && ` · ${sale.accountName}`}
          {sale.status === 'INVOICED' && sale.invoice && ` · ${invoiceTypeLabel(sale.invoice.invoiceType)} N° ${sale.invoice.number}`}
        </span>
        {note && <span id={noteId} className="sales-item-note">{note}</span>}
      </div>
      <strong className="sales-item-total">{total}</strong>
      <span className="sales-item-status"><span className={`status-label status-label-${color}`}>{label}</span></span>
      <span className="sales-item-action">
        {sale.error && (
          <button type="button" className="form-page-secondary" disabled={disabled} onClick={onRetry} aria-label={`Volver a buscar los datos de la venta ${sale.number}`}>
            Reintentar
          </button>
        )}
        {canBeInvoiced(sale) && !sale.error && (
          <button type="button" className="form-page-secondary" disabled={disabled || needsDraft(sale)} onClick={onInvoice} aria-label={`Facturar la venta ${sale.number}`}>
            Facturar
          </button>
        )}
        {sale.status === 'INVOICED' && (
          <button type="button" className="form-page-secondary" disabled={disabled} onClick={onView} aria-label={`Ver la factura de la venta ${sale.number}`}>
            Ver factura
          </button>
        )}
        {sale.status === 'PENDING' && (
          <button type="button" className="form-page-secondary" disabled={disabled} onClick={onVerify} aria-label={`Verificar la venta ${sale.number}`}>
            {verifying ? 'Verificando…' : 'Verificar'}
          </button>
        )}
      </span>
    </li>
  );
};

export default SaleRow;

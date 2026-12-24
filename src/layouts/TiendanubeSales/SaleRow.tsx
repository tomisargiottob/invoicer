import { Sale, SaleStatus } from '../../requests/tiendanubeRequests';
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

export const getSaleKey = ({ storeId, orderId }: Sale) => `${storeId}:${orderId}`;
export const canBeInvoiced = ({ status }: Sale) => status === 'NOT_INVOICED' || status === 'REJECTED';
export const isComplete = ({ missing }: Sale) => !missing.length;

const getNote = (sale: Sale) => {
  const { status, refunded, missing, invoice } = sale;
  if (refunded) return 'La venta fue devuelta o cancelada. Revisá si falta emitir la nota de crédito.';
  if (status === 'PENDING') return 'Se cortó la conexión con AFIP y no sabemos si la factura se emitió.';
  const notes = canBeInvoiced(sale) ? [...missing] : [];
  if (status === 'REJECTED') notes.unshift(`AFIP rechazó la factura: ${invoice?.reason || 'no indicó el motivo'}`);
  return notes.join('. ');
};

const SaleRow = ({
  sale, showStore, selected, disabled, verifying, onToggle, onInvoice, onView, onVerify,
}: {
  sale: Sale;
  showStore: boolean;
  selected: boolean;
  disabled: boolean;
  verifying: boolean;
  onToggle: () => void;
  onInvoice: () => void;
  onView: () => void;
  onVerify: () => void;
}) => {
  const { label, color } = statusLabels[sale.status];
  const note = getNote(sale);
  const noteId = `tiendanube-note-${sale.storeId}-${sale.orderId}`;
  const total = sale.currency === 'ARS'
    ? formatCurrency(sale.total)
    : `${sale.currency} ${sale.total.toLocaleString('es-AR', { minimumFractionDigits: 2 })}`;

  return (
    <li className="tiendanube-sale">
      <span className="tiendanube-sale-check">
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
      <div className="tiendanube-sale-info">
        <strong>{sale.customer || 'Sin nombre'}</strong>
        <span className="tiendanube-hint">
          Venta #{sale.number} · {convertDateToDDMMAAAASeparated(new Date(sale.date))}
          {showStore && ` · ${sale.storeName}`}
          {sale.status === 'INVOICED' && sale.invoice && ` · ${invoiceTypeLabel(sale.invoice.invoiceType)} N° ${sale.invoice.number}`}
        </span>
        {note && <span id={noteId} className="tiendanube-sale-note">{note}</span>}
      </div>
      <strong className="tiendanube-sale-total">{total}</strong>
      <span className="tiendanube-sale-status"><span className={`status-label status-label-${color}`}>{label}</span></span>
      <span className="tiendanube-sale-action">
        {canBeInvoiced(sale) && (
          <button type="button" className="form-page-secondary" disabled={disabled} onClick={onInvoice} aria-label={`Facturar la venta ${sale.number}`}>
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

import { useRef, useState } from 'react';
import { faEllipsisVertical, faEye } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import Invoice from '../../class/Invoice/Invoice';
import { invoiceTypeLabel } from '../../class/Invoice/types/InvoiceTypes';
import PrintInvoiceButton, { isPrintable } from '../../components/PdfDownload/PrintInvoiceButton';
import { CuitAccount, setCurrentInvoice } from '../../store/CuitSlice';
import useDismissibleMenu from '../../utils/useDismissibleMenu';
import { duplicateInvoice } from '../NewInvoice/duplicateInvoice';

interface InvoiceActionsProps {
  invoice: Invoice;
  cuit: CuitAccount;
  /** Sin conexión con ARCA no se pueden emitir comprobantes */
  isConnected: boolean;
  onSend: () => void;
}

const InvoiceActions = ({ invoice, cuit, isConnected, onSend }: InvoiceActionsProps) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [isOpen, setIsOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => setIsOpen(false);
  const onBlur = useDismissibleMenu({ isOpen, container, trigger, onClose: close });

  const label = `${invoiceTypeLabel(invoice.invoiceType)} ${invoice.number}`;
  const menuId = `home-menu-${invoice._id}`;
  // Las facturas v1 no se pueden enviar ni usar como base de otra
  const hasMenu = isPrintable(invoice) && invoice.version !== 'v1';
  const isBillable = isConnected && !invoice.invoiceType.startsWith('NOTA');

  const openInvoice = (path: string) => {
    dispatch(setCurrentInvoice({ invoiceNumber: invoice._id }));
    navigate(path);
  };

  const send = () => {
    close();
    // Al cerrar el diálogo, el foco vuelve acá y no a una opción que ya no está
    trigger.current?.focus();
    onSend();
  };

  return (
    <div className="home-row-actions" ref={container} onBlur={onBlur}>
      <button
        type="button"
        className="home-icon-button"
        aria-label={`Ver ${label}`}
        title="Ver"
        onClick={() => openInvoice(`/viewInvoice?invoiceNumber=${invoice._id}`)}
      >
        <FontAwesomeIcon icon={faEye} />
      </button>
      {isPrintable(invoice) && <PrintInvoiceButton className="home-icon-button" invoice={invoice} cuit={cuit} iconOnly />}
      {hasMenu && (
        <button
          type="button"
          ref={trigger}
          className="home-icon-button"
          aria-label={`Más acciones de ${label}`}
          title="Más acciones"
          aria-expanded={isOpen}
          aria-controls={menuId}
          onClick={() => setIsOpen(!isOpen)}
        >
          <FontAwesomeIcon icon={faEllipsisVertical} fixedWidth />
        </button>
      )}
      {isOpen && (
        <div id={menuId} className="home-menu">
          {isBillable && (
            <button type="button" onClick={() => navigate('/newInvoice', { state: duplicateInvoice(invoice, cuit) })}>
              Duplicar factura
            </button>
          )}
          <button type="button" onClick={send}>Enviar por correo</button>
          {isBillable && !invoice.annulled && (
            <button
              type="button"
              className="home-menu-annul"
              onClick={() => openInvoice(`/editInvoice?invoiceNumber=${invoice._id}&credit=true`)}
            >
              Anular
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default InvoiceActions;

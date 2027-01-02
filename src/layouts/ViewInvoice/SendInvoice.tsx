import { useState } from 'react';
import Invoice from '../../class/Invoice/Invoice';
import { CuitAccount } from '../../store/CuitSlice';
import SendInvoiceDialog from './SendInvoiceDialog';

const SendInvoice = ({ invoice, cuit }: { invoice: Invoice; cuit: CuitAccount }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button type="button" className="form-page-secondary view-invoice-secondary" onClick={() => setIsOpen(true)}>
        Enviar por correo
      </button>
      {isOpen && <SendInvoiceDialog invoice={invoice} cuit={cuit} onClose={() => setIsOpen(false)} />}
    </>
  );
};

export default SendInvoice;

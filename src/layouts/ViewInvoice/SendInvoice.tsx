import { FormEvent, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import Toastify from 'toastify-js';
import Invoice from '../../class/Invoice/Invoice';
import { invoiceTypeLabel } from '../../class/Invoice/types/InvoiceTypes';
import Input from '../../components/Input';
import { sendInvoiceEmail } from '../../requests/invoiceRequests';
import { getErrorMessage } from '../../requests/userRequest';
import { CuitAccount, setInvoiceDelivery } from '../../store/CuitSlice';
import { useAppSelector } from '../../store/store';

const SendInvoice = ({ invoice, cuit }: { invoice: Invoice; cuit: CuitAccount }) => {
  const dispatch = useDispatch();
  const user = useAppSelector((state) => state.user);
  const [to, setTo] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);

  const openDialog = () => {
    setTo(invoice.mailTo || '');
    setError('');
    dialog.current?.showModal();
  };

  const onSend = async (event: FormEvent) => {
    event.preventDefault();
    if (!to.trim()) {
      setError('Ingresá el correo electrónico');
      return;
    }
    setError('');
    setSending(true);
    try {
      const { mailTo, mailSentAt } = await sendInvoiceEmail({ user, cuit: cuit.id, invoiceId: invoice._id!, to });
      dispatch(setInvoiceDelivery({ id: invoice._id!, mailTo, mailSentAt }));
      dialog.current?.close();
      Toastify({
        text: `Enviamos el comprobante a ${mailTo}`,
        style: { background: 'green', color: 'white' },
        position: 'center',
        duration: 3000,
      }).showToast();
    } catch (err) {
      setError(getErrorMessage(err, 'No pudimos enviar el correo. Volvé a intentarlo en unos minutos'));
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button type="button" className="form-page-secondary view-invoice-secondary" onClick={openDialog}>
        Enviar por correo
      </button>
      <dialog ref={dialog} className="form-page-dialog" aria-labelledby="view-invoice-send-title">
        <form onSubmit={onSend} noValidate>
          <h2 id="view-invoice-send-title">
            Enviar {invoiceTypeLabel(invoice.invoiceType)} N° {String(invoice.number).padStart(8, '0')}
          </h2>
          <Input
            label="Correo del cliente"
            type="email"
            placeholder="cliente@ejemplo.com"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
          <p className="form-page-hint">
            Le va a llegar el PDF desde una dirección de Facturama. Si responde ese correo, no vas a recibir la respuesta.
          </p>
          {error && <div className="form-page-errors" role="alert">{error}</div>}
          <div className="form-page-actions">
            <button type="button" className="form-page-secondary" onClick={() => dialog.current?.close()}>
              Volver
            </button>
            <button type="submit" className="button form-page-submit" disabled={sending}>
              {sending ? 'Enviando…' : 'Enviar'}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
};

export default SendInvoice;

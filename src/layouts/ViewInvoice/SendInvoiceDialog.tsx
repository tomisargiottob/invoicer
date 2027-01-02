import '../../components/FormPage/index.css';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import toast from '../../components/Toast';
import Invoice from '../../class/Invoice/Invoice';
import { invoiceTypeLabel } from '../../class/Invoice/types/InvoiceTypes';
import Input from '../../components/Input';
import { sendInvoiceEmail } from '../../requests/invoiceRequests';
import { getErrorMessage } from '../../requests/userRequest';
import { CuitAccount, setInvoiceDelivery } from '../../store/CuitSlice';
import { useAppSelector } from '../../store/store';

// Se abre al mostrarse. onClose tiene que dejar de mostrarlo
const SendInvoiceDialog = ({ invoice, cuit, onClose }: { invoice: Invoice; cuit: CuitAccount; onClose: () => void }) => {
  const dispatch = useDispatch();
  const user = useAppSelector((state) => state.user);
  const [to, setTo] = useState(invoice.mailTo || '');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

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
      toast.success(`Enviamos el comprobante a ${mailTo}`);
      dialog.current?.close();
    } catch (err) {
      setError(getErrorMessage(err, 'No pudimos enviar el correo. Volvé a intentarlo en unos minutos'));
      setSending(false);
    }
  };

  return (
    <dialog ref={dialog} className="form-page-dialog" aria-labelledby="view-invoice-send-title" onClose={onClose}>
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
  );
};

export default SendInvoiceDialog;

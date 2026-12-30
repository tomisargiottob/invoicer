import { useState } from 'react';
import { useDispatch } from 'react-redux';
import StatusTypes from '../../class/Invoice/types/StatusTypes';
import toast from '../../components/Toast';
import { getBalances } from '../../requests/balanceRequests';
import { getInvoices, verifyInvoice } from '../../requests/invoiceRequests';
import { getErrorMessage } from '../../requests/userRequest';
import { CuitAccount, setCuitBalances, setCuitInvoices, setInvoiceVerification } from '../../store/CuitSlice';
import { isActiveCuit, useAppSelector } from '../../store/store';

const PAGE_SIZE = 10;

// Una factura queda pendiente si se corta la conexión antes de recibir la respuesta. AFIP pudo haberla emitido o no
const VerifyInvoice = ({ invoiceId, cuit }: { invoiceId: string; cuit: CuitAccount }) => {
  const dispatch = useDispatch();
  const user = useAppSelector((state) => state.user);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');

  // Se conservan la página y los filtros de la lista
  const refresh = async () => {
    const { invoicesPage: page, invoicesFilter: filter, invoicesStatus: listStatus, invoicesOrigin: origin } = cuit;
    const [{ invoices, count }, balances] = await Promise.all([
      getInvoices({ user, cuit: cuit.id, skip: (page - 1) * PAGE_SIZE, filter, status: listStatus, origin }),
      getBalances({ user, cuit: cuit.id }),
    ]);
    if (!isActiveCuit(cuit.id)) return;
    dispatch(setCuitBalances({ balances }));
    // Si ya no está en la lista, por ejemplo porque se ven solo las pendientes, esta pantalla se quedaría sin la factura que está mostrando
    if (invoices.some(({ _id }: { _id: string }) => _id === invoiceId)) {
      dispatch(setCuitInvoices({ invoices, totalInvoices: count, page, filter, status: listStatus, origin }));
    }
  };

  const verify = async () => {
    setError('');
    setVerifying(true);
    try {
      const verification = await verifyInvoice({ user, cuit: cuit.id, invoiceId });
      // Ya se verificó: si falla la actualización, igual se ve el resultado
      await refresh().catch(console.error);
      if (isActiveCuit(cuit.id)) dispatch(setInvoiceVerification({ id: invoiceId, ...verification }));
      if (verification.status === StatusTypes.PROCESSED) toast.success('AFIP confirmó que el comprobante se emitió');
      if (verification.status === StatusTypes.REJECTED) toast.warning('AFIP no emitió este comprobante. Podés generar uno nuevo');
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo verificar el comprobante. Volvé a intentarlo.'));
      setVerifying(false);
    }
  };

  return (
    <section className="form-page-panel view-invoice-verification" aria-labelledby="view-invoice-verification-title">
      <div>
        <h2 id="view-invoice-verification-title">No sabemos si AFIP emitió este comprobante</h2>
        <p>Se cortó la conexión antes de recibir la respuesta. Verificalo antes de generar otro, para no facturar dos veces.</p>
      </div>
      <button type="button" className="button form-page-submit" disabled={verifying} onClick={verify}>
        {verifying ? 'Verificando…' : 'Verificar'}
      </button>
      {error && <div className="form-page-errors" role="alert">{error}</div>}
    </section>
  );
};

export default VerifyInvoice;

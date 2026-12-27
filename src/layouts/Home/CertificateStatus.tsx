import { useState } from 'react';
import { useDispatch } from 'react-redux';
import Button from '../../components/Button';
import { requestDelegation } from '../../requests/cuitRequests';
import { CuitAccount, setActiveCuitAccount } from '../../store/CuitSlice';
import { isActiveCuit, useAppSelector } from '../../store/store';
import { setUserCuitAccounts } from '../../store/UserSlice';

// ARCA antepone un código interno: "ns1:cms.cert.expired: Certificado expirado"
const getReason = (error: string) => error.replace(/^\w+:[\w.]+:\s*/, '');

// Se muestra cuando falla la conexión de un CUIT que factura con su propio certificado
const CertificateStatus = ({ cuit, error, onRetry }: { cuit: CuitAccount, error: string, onRetry: () => Promise<unknown> }) => {
  const dispatch = useDispatch();
  const user = useAppSelector((state) => state.user);
  const [retrying, setRetrying] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [requestError, setRequestError] = useState('');

  const retry = async () => {
    setRetrying(true);
    await onRetry();
    setRetrying(false);
  };

  const request = async () => {
    setRequestError('');
    setRequesting(true);
    try {
      const updated = await requestDelegation({ user, id: cuit.id });
      dispatch(setUserCuitAccounts({ cuitAccounts: user.cuitAccounts.map((account) => (account.id === cuit.id ? updated : account)) }));
      // Con el pedido hecho, el inicio pasa a mostrar los pasos que siguen
      if (isActiveCuit(cuit.id)) dispatch(setActiveCuitAccount({ cuit: updated }));
    } catch (err: any) {
      setRequestError(err.message);
    }
    setRequesting(false);
  };

  return (
    <section className="home-panel home-delegation" aria-labelledby="home-certificate-title">
      <h2 id="home-certificate-title">No pudimos conectar este CUIT con ARCA</h2>
      <p role="status">Motivo: {getReason(error)}</p>
      <p>
        Puede ser una falla momentánea de ARCA: volvé a comprobar en unos minutos. Si venció tu certificado, no hace
        falta renovarlo: podés autorizar a Facturama en ARCA y seguir con el mismo CUIT. Tus facturas, los importes que
        cargaste y tus integraciones se conservan.
      </p>
      {requestError && <div className="form-page-errors" role="alert">{requestError}</div>}
      <div className="home-actions">
        <Button className="home-link-button" onClick={request} disabled={requesting}>
          {requesting ? 'Enviando…' : 'Pasar a delegación'}
        </Button>
        <Button className="home-primary-button" onClick={retry} disabled={retrying}>
          {retrying ? 'Comprobando…' : 'Volver a comprobar'}
        </Button>
      </div>
    </section>
  );
};

export default CertificateStatus;

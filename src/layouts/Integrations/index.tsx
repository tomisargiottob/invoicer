import '../../components/FormPage/index.css';
import './index.css';
import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/Button';
import Navbar from '../../components/Navbar';
import Spinner from '../../components/Spinner/Spinner';
import { SalesChannel, salesChannelNames } from '../../class/Invoice/types/SalesChannels';
import { disconnectAccount, getAuthorizationUrl, getIntegrations, Integration, SalesAccount, updateAccount } from '../../requests/salesRequests';
import { getErrorMessage } from '../../requests/userRequest';
import { setActiveCuitAccount, unsetCuitAccount } from '../../store/CuitSlice';
import { isActiveCuit, useAppSelector } from '../../store/store';

const channelTexts: Record<SalesChannel, { description: string, warning?: string, connectAnother: string }> = {
  tiendanube: {
    description: 'Facturá las ventas pagadas de tu tienda.',
    connectAnother: 'Conectar otra tienda',
  },
  mercadolibre: {
    description: 'Facturá tus ventas de Mercado Libre. Las compras con carrito van en una sola factura.',
    warning: 'Si usás el Facturador de Mercado Libre, desactivá la emisión automática antes de facturar desde acá. Si no, una venta puede quedar facturada dos veces.',
    connectAnother: 'Conectar otra cuenta',
  },
  mercadopago: {
    description: 'Facturá lo que cobrás con QR, Point y links de pago.',
    warning: 'Si ya facturás estos cobros con otro sistema, no los factures también desde acá. Si vendés por Tiendanube, conectá también tu tienda con este CUIT: así cada venta aparece una sola vez.',
    connectAnother: 'Conectar otra cuenta',
  },
};

const Integrations = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const user = useAppSelector((state) => state.user);
  const cuit = useAppSelector((state) => state.cuit);

  const [integrations, setIntegrations] = useState<Integration[] | null>(null);
  const [error, setError] = useState('');
  const [opening, setOpening] = useState<SalesChannel | null>(null);
  const [accountToDisconnect, setAccountToDisconnect] = useState<SalesAccount | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);
  const [updating, setUpdating] = useState('');
  const disconnectDialog = useRef<HTMLDialogElement>(null);

  const loadIntegrations = async () => {
    const cuitId = cuit.id;
    try {
      const response = await getIntegrations({ user, cuit: cuitId });
      if (isActiveCuit(cuitId)) setIntegrations(response);
    } catch (err) {
      if (isActiveCuit(cuitId)) setError(getErrorMessage(err, 'No se pudieron cargar las integraciones. Volvé a intentarlo.'));
    }
  };

  useEffect(() => {
    if (!cuit.id) {
      navigate('/');
      return;
    }
    setIntegrations(null);
    setError('');
    loadIntegrations();
  }, [cuit.id]);

  useEffect(() => {
    // Al volver atrás desde el canal el navegador puede restaurar la página con el botón deshabilitado
    const onPageShow = () => setOpening(null);
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  const connect = async (channel: SalesChannel) => {
    setError('');
    setOpening(channel);
    try {
      window.location.href = await getAuthorizationUrl({ user, cuit: cuit.id, channel });
    } catch (err) {
      setOpening(null);
      setError(getErrorMessage(err, `No se pudo abrir ${salesChannelNames[channel]}. Volvé a intentarlo.`));
    }
  };

  const changeTransfers = async ({ channel, accountId }: SalesAccount, includeTransfers: boolean) => {
    setUpdating(accountId);
    setError('');
    try {
      await updateAccount({ user, cuit: cuit.id, channel, accountId, includeTransfers });
      await loadIntegrations();
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo guardar el cambio. Volvé a intentarlo.'));
    }
    setUpdating('');
  };

  const disconnect = async () => {
    const { channel, accountId } = accountToDisconnect!;
    setDisconnecting(true);
    setError('');
    try {
      await disconnectAccount({ user, cuit: cuit.id, channel, accountId });
      await loadIntegrations();
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo desconectar la cuenta. Volvé a intentarlo.'));
    }
    setDisconnecting(false);
    disconnectDialog.current?.close();
  };

  const hasAccounts = integrations?.some(({ accounts }) => accounts.length > 0);

  return (
    <>
      <Navbar
        selectedProfile={cuit.id ? cuit : undefined}
        onSelectedProfile={(profile) => {
          if (profile.id === cuit.id) return;
          dispatch(unsetCuitAccount());
          dispatch(setActiveCuitAccount({ cuit: profile }));
        }}
        paymentRequired={user.paymentRequired}
      />
      <main className="form-page integrations">
        <div className="form-page-content">
          <button type="button" className="form-page-back" onClick={() => navigate('/')}>
            ← Volver a facturas
          </button>
          <header className="form-page-header">
            <div>
              <h1>Integraciones</h1>
              <p>{cuit.fullname} · CUIT {cuit.cuit}</p>
            </div>
            {hasAccounts && (
              <Button className="form-page-submit" onClick={() => navigate('/sales')}>Ver ventas</Button>
            )}
          </header>
          <p className="integrations-text">
            Conectá los lugares donde vendés para facturar esas ventas con este CUIT. No se emite ninguna factura sin que
            la confirmes.
          </p>

          {error && <div className="form-page-errors" role="alert">{error}</div>}
          {!integrations && !error && <Spinner />}
          {!integrations && error && (
            <button type="button" className="form-page-back" onClick={() => { setError(''); loadIntegrations(); }}>Reintentar</button>
          )}

          {integrations?.map(({ channel, available, accounts }) => {
            const name = salesChannelNames[channel];
            const { description, warning, connectAnother } = channelTexts[channel];
            return (
              <section key={channel} className="form-page-panel" aria-labelledby={`integrations-${channel}`}>
                <h2 id={`integrations-${channel}`}>{name}</h2>
                <p className="integrations-text">{description}</p>
                {warning && <p className="integrations-warning">{warning}</p>}
                {accounts.length > 0 && (
                  <ul className="integrations-accounts">
                    {accounts.map((account) => (
                      <li key={account.accountId} className="integrations-account">
                        <strong>{account.name}</strong>
                        <button
                          type="button"
                          className="integrations-disconnect"
                          aria-label={`Desconectar ${account.name}`}
                          onClick={() => { setAccountToDisconnect(account); disconnectDialog.current?.showModal(); }}
                        >
                          Desconectar
                        </button>
                        {account.includeTransfers !== undefined && (
                          <label className="integrations-option">
                            <input
                              type="checkbox"
                              checked={account.includeTransfers}
                              disabled={Boolean(updating)}
                              onChange={(event) => changeTransfers(account, event.target.checked)}
                            />
                            <span>
                              Incluir transferencias recibidas
                              <small>
                                No todas son ventas: también aparece la plata que te pasás vos o que te manda un
                                familiar. En Ventas las vas a tener que marcar una por una.
                              </small>
                            </span>
                          </label>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {available ? (
                  <button
                    type="button"
                    className="form-page-secondary"
                    disabled={Boolean(opening)}
                    onClick={() => connect(channel)}
                  >
                    {opening === channel ? `Abriendo ${name}…` : accounts.length ? connectAnother : `Conectar ${name}`}
                  </button>
                ) : (
                  <p className="integrations-warning">La conexión no está disponible por el momento.</p>
                )}
              </section>
            );
          })}

          <dialog ref={disconnectDialog} className="form-page-dialog" aria-labelledby="integrations-disconnect-title">
            <h2 id="integrations-disconnect-title">¿Desconectar {accountToDisconnect?.name}?</h2>
            <p>Vas a dejar de ver sus ventas. Las facturas que ya emitiste se conservan.</p>
            <div className="form-page-actions">
              <button type="button" className="form-page-secondary" onClick={() => disconnectDialog.current?.close()}>Volver</button>
              <button type="button" className="form-page-dialog-confirm" disabled={disconnecting} onClick={disconnect}>
                {disconnecting ? 'Desconectando…' : 'Desconectar'}
              </button>
            </div>
          </dialog>
        </div>
      </main>
    </>
  );
};

export default Integrations;

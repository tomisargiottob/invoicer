import '../../components/FormPage/index.css';
import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Button from '../../components/Button';
import Spinner from '../../components/Spinner/Spinner';
import { getUserCuits } from '../../requests/cuitRequests';
import { SalesChannel, salesChannelNames } from '../../class/Invoice/types/SalesChannels';
import { connectAccount, getAuthorizationUrl } from '../../requests/salesRequests';
import { getErrorMessage } from '../../requests/userRequest';
import { CuitAccount, setActiveCuitAccount, unsetCuitAccount } from '../../store/CuitSlice';
import { useAppSelector } from '../../store/store';
import { setUserCuitAccounts } from '../../store/UserSlice';

// El CUIT desde el que se pidió la conexión. El backend verifica la firma
const getCuitFromState = (state: string): string => {
  try {
    return JSON.parse(atob(state.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).cuit || '';
  } catch (err) {
    return '';
  }
};

// El canal vuelve acá después de autorizar la conexión. En Tiendanube también se llega al instalar la aplicación
// desde su tienda, sin haber elegido el CUIT
const IntegrationCallback = ({ channel }: { channel: SalesChannel }) => {
  const channelName = salesChannelNames[channel];
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const user = useAppSelector((state) => state.user);
  const code = params.get('code') || '';
  const state = params.get('state') || '';

  const [accounts, setAccounts] = useState<CuitAccount[] | null>(null);
  const [cuitId, setCuitId] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState('');
  const started = useRef(false);

  const connect = async (id: string, userAccounts: CuitAccount[]) => {
    setError('');
    setConnecting(true);
    try {
      await connectAccount({ user, cuit: id, channel, code, state: state || undefined });
      dispatch(unsetCuitAccount());
      dispatch(setActiveCuitAccount({ cuit: userAccounts.find((account) => account.id === id)! }));
      navigate('/sales', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo conectar la cuenta. Volvé a intentarlo.'));
      setConnecting(false);
    }
  };

  useEffect(() => {
    // El permiso se puede usar una sola vez
    if (!user.id || started.current) return;
    started.current = true;
    const start = async () => {
      try {
        const userAccounts: CuitAccount[] = await getUserCuits({ user });
        const requestedCuit = userAccounts.find((account) => account.id === getCuitFromState(state));
        dispatch(setUserCuitAccounts({ cuitAccounts: userAccounts }));
        setAccounts(userAccounts);
        setCuitId(requestedCuit?.id || (userAccounts.length === 1 ? userAccounts[0].id : ''));
        if (!code) setError(`${channelName} no autorizó la conexión. Volvé a intentarlo.`);
        else if (requestedCuit) await connect(requestedCuit.id, userAccounts);
        else if (channel !== 'tiendanube') setError('El pedido de conexión no es válido. Elegí el CUIT y volvé a conectar la cuenta.');
      } catch (err) {
        setAccounts([]);
        setError('No pudimos cargar tus CUIT. Recargá la página.');
      }
    };
    start();
  }, [user.id]);

  // Pide un permiso nuevo: el anterior ya se usó o venció
  const retry = async () => {
    try {
      window.location.href = await getAuthorizationUrl({ user, cuit: cuitId, channel });
    } catch (err) {
      setError(getErrorMessage(err, `No se pudo abrir ${channelName}. Volvé a intentarlo.`));
    }
  };

  const isLoading = !accounts || (connecting && Boolean(state));

  return (
    <main className="form-page">
      <div className="form-page-content">
        <button type="button" className="form-page-back" onClick={() => navigate('/')}>
          ← Volver al inicio
        </button>
        <header className="form-page-header">
          <div>
            <h1>Conectar {channelName}</h1>
            {isLoading && <p role="status">Conectando tu cuenta…</p>}
          </div>
        </header>
        {isLoading ? <Spinner /> : (
          <section className="form-page-panel">
            {accounts.length > 0 ? (
              <>
                <h2>¿Con qué CUIT vas a facturar estas ventas?</h2>
                <label className="input-container">
                  <span className="input-label">CUIT</span>
                  <select className="input" value={cuitId} onChange={(event) => setCuitId(event.target.value)}>
                    <option value="" disabled>Elegí un CUIT</option>
                    {accounts.map((account) => (
                      <option key={account.id} value={account.id}>{account.fullname} · {account.cuit}</option>
                    ))}
                  </select>
                </label>
              </>
            ) : !error && (
              <>
                <h2>Primero agregá tu CUIT</h2>
                <p>Cuando lo tengas, conectá la cuenta desde “Integraciones”.</p>
              </>
            )}
            {error && <div className="form-page-errors" role="alert" style={{ marginTop: 16 }}>{error}</div>}
            <div className="form-page-actions" style={{ marginTop: 24 }}>
              {accounts.length > 0 ? (
                <Button
                  className="form-page-submit"
                  disabled={!cuitId || connecting}
                  onClick={error ? retry : () => connect(cuitId, accounts)}
                >
                  {connecting ? 'Conectando…' : error ? 'Volver a conectar' : 'Conectar cuenta'}
                </Button>
              ) : !error && (
                <Button className="form-page-submit" onClick={() => navigate('/newProfile')}>Agregar CUIT</Button>
              )}
            </div>
          </section>
        )}
      </div>
    </main>
  );
};

export default IntegrationCallback;

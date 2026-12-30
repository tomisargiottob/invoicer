import '../../components/FormPage/index.css';
import './index.css';
import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import { CuitOverview, getOverview, PurchaseVat } from '../../requests/cuitRequests';
import { CuitAccount, setActiveCuitAccount, setInvoicesFilters, unsetCuitAccount } from '../../store/CuitSlice';
import { useAppSelector } from '../../store/store';
import { setUserCuitAccounts } from '../../store/UserSlice';
import Monotributistas from './Monotributistas';
import Registered from './Registered';
import { isMonotributista, Problem } from './status';

// El valor de ?tipo= en la URL
const REGISTERED_TAB = 'inscriptos';

const Overview = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [searchParams] = useSearchParams();
  const user = useAppSelector((state) => state.user);
  const activeCuit = useAppSelector((state) => state.cuit);
  const [cuits, setCuits] = useState<CuitOverview[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const load = async () => {
    setStatus('loading');
    try {
      const overview = await getOverview({ user });
      setCuits(overview);
      // Al recargar la página, el menú de CUIT está vacío
      dispatch(setUserCuitAccounts({ cuitAccounts: overview }));
      setStatus('ready');
    } catch (err) {
      setStatus('error');
    }
  };

  useEffect(() => {
    if (user.id) load();
  }, [user.id]);

  // Con un estado, el inicio muestra solo esas facturas
  const openCuit = (cuit: CuitAccount, { invoicesStatus, path = '/' }: Pick<Problem, 'invoicesStatus' | 'path'> = {}) => {
    if (cuit.id !== activeCuit.id) {
      // Descarta las facturas y la sesión de AFIP del CUIT anterior
      dispatch(unsetCuitAccount());
      dispatch(setActiveCuitAccount({ cuit }));
    }
    if (invoicesStatus) dispatch(setInvoicesFilters({ status: invoicesStatus, origin: '', filter: '' }));
    navigate(path);
    // En una lista larga, el inicio se abriría por la mitad
    window.scrollTo(0, 0);
  };

  const onPurchasesSaved = (cuitId: string, purchases: PurchaseVat) => setCuits((current) => current.map((cuit) => (
    cuit.id === cuitId && cuit.vatReturn ? { ...cuit, vatReturn: { ...cuit.vatReturn, purchases } } : cuit)));

  const monotributistas = cuits.filter(isMonotributista);
  const registered = cuits.filter((cuit) => !isMonotributista(cuit));
  const isRegisteredTab = registered.length > 0 && (searchParams.get('tipo') === REGISTERED_TAB || !monotributistas.length);
  const tabs = [
    { title: 'Monotributistas', count: monotributistas.length, to: '/overview', isActive: !isRegisteredTab },
    { title: 'Responsables inscriptos', count: registered.length, to: `/overview?tipo=${REGISTERED_TAB}`, isActive: isRegisteredTab },
  ].filter(({ count }) => count > 0);
  const isOwnCuit = cuits.length === 1;

  return (
    <>
      <Navbar
        selectedProfile={activeCuit.id ? activeCuit : undefined}
        onSelectedProfile={(cuit) => openCuit(cuit)}
        paymentRequired={user.paymentRequired}
      />
      <main className="form-page">
        <div className="form-page-content overview-content">
          <button type="button" className="form-page-back" onClick={() => navigate('/')}>
            ← Volver al inicio
          </button>

          {(status !== 'ready' || !cuits.length) && (
            <header className="form-page-header">
              <div>
                <h1>Visión global</h1>
                <p>El estado de todos los CUIT de tu cuenta.</p>
              </div>
            </header>
          )}
          {status === 'loading' && <p role="status">Cargando tus CUIT…</p>}
          {status === 'error' && (
            <div className="form-page-errors" role="alert">
              <p>No pudimos cargar tus CUIT.</p>
              <button type="button" className="form-page-back" onClick={load}>Reintentar</button>
            </div>
          )}
          {status === 'ready' && !cuits.length && (
            <section className="form-page-panel overview-empty">
              <p>Todavía no tenés ningún CUIT. Agregá el primero para ver acá cuánto facturó y si hay algo para revisar.</p>
              <Link className="form-page-secondary" to="/newProfile">Agregar CUIT</Link>
            </section>
          )}

          {status === 'ready' && cuits.length > 0 && (
            <>
              <nav className="overview-tabs" aria-label="Tipo de CUIT">
                {tabs.map(({ title, count, to, isActive }) => (
                  <Link key={to} to={to} aria-current={isActive ? 'page' : undefined}>
                    {title} <span>{count}</span>
                  </Link>
                ))}
              </nav>
              {isRegisteredTab
                ? <Registered cuits={registered} isOwnCuit={isOwnCuit} onOpen={openCuit} onPurchasesSaved={onPurchasesSaved} />
                : <Monotributistas cuits={monotributistas} isOwnCuit={isOwnCuit} onOpen={openCuit} />}
            </>
          )}
        </div>
      </main>
    </>
  );
};

export default Overview;

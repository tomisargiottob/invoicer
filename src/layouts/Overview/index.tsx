import '../../components/FormPage/index.css';
import './index.css';
import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { getCategoryFor, MONOTRIBUTO_LIMITS_SINCE } from '../../class/Profile/types/MonotributoCategories';
import Navbar from '../../components/Navbar';
import { CuitOverview, getOverview } from '../../requests/cuitRequests';
import { CuitAccount, setActiveCuitAccount, setInvoicesFilters, unsetCuitAccount } from '../../store/CuitSlice';
import { useAppSelector } from '../../store/store';
import { setUserCuitAccounts } from '../../store/UserSlice';
import { formatCurrency, getArgentineToday } from '../../utils/utils';
import { getLimitStatus, getProblems, isMonotributista, Problem, WARNING_PERCENT } from './status';

const COLUMNS = 6;

// Quien no indicó su categoría va al final
const getPercent = (cuit: CuitOverview) => getLimitStatus(cuit)?.percent ?? -1;

// No corresponde a ese tipo de CUIT. En el celular no se muestra
const NotApplicable = () => <td className="overview-not-applicable">—</td>;

const CategoryCells = ({ cuit }: { cuit: CuitOverview }) => {
  const status = getLimitStatus(cuit);
  const matching = getCategoryFor(cuit.billed);
  return (
    <>
      <td data-label="Categoría">
        <div>
          <span className={status ? 'overview-category' : 'overview-detail'}>{cuit.monotributoCategory ?? 'Sin indicar'}</span>
          {matching !== cuit.monotributoCategory && (
            <span className="overview-detail">Por facturación:{'\u00a0'}{matching ?? 'fuera del Monotributo'}</span>
          )}
        </div>
      </td>
      {status ? (
        <td data-label="% de la categoría">
          <div>
            <span className={`overview-label overview-label-${status.level}`}>
              {Math.floor(status.percent)}%{status.label && ` · ${status.label}`}
            </span>
            <span className="overview-detail">
              {status.remaining >= 0 ? 'Le quedan' : 'Se pasó por'} {formatCurrency(Math.abs(status.remaining))}
            </span>
          </div>
        </td>
      ) : <NotApplicable />}
    </>
  );
};

const Overview = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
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

  const month = getArgentineToday().toLocaleDateString('es-AR', { month: 'long', timeZone: 'UTC' });
  const vatTitle = `IVA acumulado de ${month}`;
  const monotributistas = cuits.filter(isMonotributista).sort((previous, next) => getPercent(next) - getPercent(previous));
  const registered = cuits.filter((cuit) => !isMonotributista(cuit)).sort((previous, next) => next.billed - previous.billed);
  const groups = [
    { title: 'Monotributistas', cuits: monotributistas },
    { title: 'Responsables inscriptos', cuits: registered },
  ].filter((group) => group.cuits.length > 0);
  const nearLimit = monotributistas.filter((cuit) => getPercent(cuit) >= WARNING_PERCENT).length;
  const withProblems = cuits.filter((cuit) => getProblems(cuit).length > 0).length;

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
          <header className="form-page-header">
            <div>
              <h1>Visión global</h1>
              <p>El estado de todos los CUIT de tu cuenta.</p>
            </div>
          </header>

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
              <dl className="overview-cards">
                {monotributistas.length > 0 && (
                  <div className="form-page-panel">
                    <dt>Cerca del tope o excedidos</dt>
                    <dd><strong>{nearLimit}</strong> de {monotributistas.length} {monotributistas.length === 1 ? 'monotributista' : 'monotributistas'}</dd>
                  </div>
                )}
                <div className="form-page-panel">
                  <dt>Con algo para revisar</dt>
                  <dd><strong>{withProblems}</strong> de {cuits.length} CUIT</dd>
                </div>
              </dl>

              <section className="form-page-panel">
                <table className="overview-table">
                  <thead>
                    <tr>
                      <th scope="col">CUIT</th>
                      <th scope="col">Estado</th>
                      <th scope="col">Facturado últimos 12 meses</th>
                      <th scope="col">Categoría</th>
                      <th scope="col">% de la categoría</th>
                      <th scope="col">{vatTitle}</th>
                    </tr>
                  </thead>
                  {groups.map((group) => (
                    <tbody key={group.title}>
                      <tr className="overview-group">
                        <th scope="rowgroup" colSpan={COLUMNS}>{group.title}</th>
                      </tr>
                      {group.cuits.map((cuit) => {
                        const problems = getProblems(cuit);
                        return (
                          <tr key={cuit.id}>
                            <th scope="row">
                              <button type="button" className="overview-cuit" onClick={() => openCuit(cuit)}>{cuit.fullname}</button>
                              <span className="overview-detail">{cuit.cuit}</span>
                            </th>
                            <td data-label="Estado">
                              <div className="overview-problems">
                                {problems.map(({ level, label, invoicesStatus, path }) => (invoicesStatus || path ? (
                                  <button
                                    key={label}
                                    type="button"
                                    className={`overview-label overview-label-${level}`}
                                    aria-label={`${label} de ${cuit.fullname}, ver`}
                                    onClick={() => openCuit(cuit, { invoicesStatus, path })}
                                  >
                                    {label} →
                                  </button>
                                ) : (
                                  <span key={label} className={`overview-label overview-label-${level}`}>{label}</span>
                                )))}
                                {!problems.length && <span className="overview-detail">Sin problemas</span>}
                              </div>
                            </td>
                            <td data-label="Facturado últimos 12 meses" className="overview-amount">{formatCurrency(cuit.billed)}</td>
                            {isMonotributista(cuit) ? <CategoryCells cuit={cuit} /> : <><NotApplicable /><NotApplicable /></>}
                            {cuit.monthVat === null
                              ? <NotApplicable />
                              : <td data-label={vatTitle} className="overview-amount">{formatCurrency(cuit.monthVat)}</td>}
                          </tr>
                        );
                      })}
                    </tbody>
                  ))}
                </table>
                <ul className="overview-notes">
                  <li>Lo facturado incluye solo lo que emitiste con Facturama y lo que importaste.</li>
                  {registered.length > 0 && (
                    <li>El IVA es el débito fiscal de las facturas emitidas con Facturama este mes, menos las notas de crédito. No descuenta el IVA de tus compras ni incluye la facturación importada.</li>
                  )}
                  {monotributistas.length > 0 && (
                    <li>La categoría “por facturación” es orientativa: ARCA también tiene en cuenta alquileres, energía y superficie. Topes vigentes desde el {MONOTRIBUTO_LIMITS_SINCE}.</li>
                  )}
                  <li>El estado no comprueba la conexión con ARCA en este momento: se comprueba al entrar a cada CUIT.</li>
                </ul>
              </section>
            </>
          )}
        </div>
      </main>
    </>
  );
};

export default Overview;

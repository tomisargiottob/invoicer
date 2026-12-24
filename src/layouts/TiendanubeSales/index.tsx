import '../../components/FormPage/index.css';
import '../../components/StatusLabel/index.css';
import './index.css';
import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/Button';
import Navbar from '../../components/Navbar';
import Spinner from '../../components/Spinner/Spinner';
import { getBalances } from '../../requests/balanceRequests';
import { getInvoices } from '../../requests/invoiceRequests';
import { disconnectStore, getAuthorizationUrl, getSales, invoiceSale, Sale, SalesResponse, Store, verifyInvoice } from '../../requests/tiendanubeRequests';
import { getErrorMessage } from '../../requests/userRequest';
import { setActiveCuitAccount, setCuitBalances, setCuitInvoices, setCurrentInvoice, unsetCuitAccount } from '../../store/CuitSlice';
import { isActiveCuit, useAppSelector } from '../../store/store';
import { convertDateToDDMMAAAASeparated, formatCurrency, getArgentineToday } from '../../utils/utils';
import SaleRow, { canBeInvoiced, getSaleKey, isComplete } from './SaleRow';

const VISIBLE_SALES = 50;

const statusFilters = [
  { value: 'ALL', label: 'Todas' },
  { value: 'NOT_INVOICED', label: 'Sin facturar' },
  { value: 'INVOICED', label: 'Facturadas' },
  { value: 'REJECTED', label: 'Rechazadas' },
  { value: 'PENDING', label: 'En verificación' },
];

const TiendanubeSales = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const user = useAppSelector((state) => state.user);
  const cuit = useAppSelector((state) => state.cuit);

  const [data, setData] = useState<SalesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [days, setDays] = useState(30);
  const [status, setStatus] = useState('ALL');
  const [visible, setVisible] = useState(VISIBLE_SALES);
  const [selected, setSelected] = useState<string[]>([]);
  const [progress, setProgress] = useState<{ done: number, total: number } | null>(null);
  const [message, setMessage] = useState('');
  const [verifying, setVerifying] = useState('');
  const [storeToDisconnect, setStoreToDisconnect] = useState<Store | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);
  const confirmDialog = useRef<HTMLDialogElement>(null);
  const disconnectDialog = useRef<HTMLDialogElement>(null);
  const lastRequest = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  // Descarta la respuesta si, mientras tanto, se pidió otro período u otro CUIT
  const loadSales = async () => {
    lastRequest.current += 1;
    const request = lastRequest.current;
    setLoading(true);
    try {
      const response = await getSales({ user, cuit: cuit.id, days });
      if (request !== lastRequest.current) return;
      setData(response);
      setErrors((current) => [...current, ...response.errors]);
    } catch (err) {
      if (request !== lastRequest.current) return;
      setErrors((current) => [...current, getErrorMessage(err, 'No se pudieron cargar las ventas. Volvé a intentarlo.')]);
    }
    setLoading(false);
  };

  useEffect(() => {
    setData(null);
    setMessage('');
  }, [cuit.id]);

  useEffect(() => {
    if (!cuit.id) {
      navigate('/');
      return;
    }
    setErrors([]);
    setSelected([]);
    setVisible(VISIBLE_SALES);
    loadSales();
  }, [cuit.id, days]);

  const sales = data?.sales || [];
  const filteredSales = sales.filter((sale) => status === 'ALL' || sale.status === status);
  const selectableSales = filteredSales.filter((sale) => canBeInvoiced(sale) && isComplete(sale));
  const selectedSales = sales.filter((sale) => selected.includes(getSaleKey(sale)));
  const selectedTotal = selectedSales.reduce((total, sale) => total + sale.total, 0);
  const allSelected = selectableSales.length > 0 && selectableSales.every((sale) => selected.includes(getSaleKey(sale)));
  const busy = Boolean(progress);

  const connect = async () => {
    setErrors([]);
    try {
      window.location.href = await getAuthorizationUrl({ user, cuit: cuit.id });
    } catch (err) {
      setErrors([getErrorMessage(err, 'No se pudo abrir Tiendanube. Volvé a intentarlo.')]);
    }
  };

  const disconnect = async () => {
    setDisconnecting(true);
    setErrors([]);
    try {
      await disconnectStore({ user, cuit: cuit.id, storeId: storeToDisconnect!.storeId });
      setSelected([]);
      await loadSales();
    } catch (err) {
      setErrors([getErrorMessage(err, 'No se pudo desconectar la tienda. Volvé a intentarlo.')]);
    }
    setDisconnecting(false);
    disconnectDialog.current?.close();
  };

  const refreshCuit = async (cuitId: string) => {
    const [invoices, balances] = await Promise.all([getInvoices({ user, cuit: cuitId }), getBalances({ user, cuit: cuitId })]);
    if (!isActiveCuit(cuitId)) return;
    dispatch(setCuitInvoices({ invoices: invoices.invoices, totalInvoices: invoices.count }));
    dispatch(setCuitBalances({ balances }));
  };

  const invoiceSelected = async () => {
    confirmDialog.current?.close();
    const cuitId = cuit.id;
    const failures: string[] = [];
    let done = 0;
    setErrors([]);
    setMessage('');
    // De a una: AFIP exige números consecutivos
    for (const sale of selectedSales) {
      // Al salir de la pantalla o cambiar de CUIT no se emiten las que faltan
      if (!mounted.current || !isActiveCuit(cuitId)) break;
      setProgress({ done, total: selectedSales.length });
      try {
        await invoiceSale({ user, cuit: cuitId, sale });
      } catch (err) {
        failures.push(`Venta #${sale.number}: ${getErrorMessage(err, 'No se pudo facturar.')}`);
      }
      done += 1;
    }
    setProgress(null);
    refreshCuit(cuitId).catch(console.error);
    if (!mounted.current || !isActiveCuit(cuitId)) return;
    const invoiced = done - failures.length;
    setSelected([]);
    if (invoiced) setMessage(invoiced === 1 ? 'Se emitió 1 factura.' : `Se emitieron ${invoiced} facturas.`);
    setErrors(failures);
    await loadSales();
  };

  const openInvoiceForm = ({ invoiceData, missing, storeId, orderId, number }: Sale) => {
    navigate('/newInvoice', { state: { draft: { ...invoiceData, tiendanubeOrder: { storeId, orderId, number } }, missing } });
  };

  const viewInvoice = ({ invoice }: Sale) => {
    // El detalle busca entre las facturas cargadas. Queda como una búsqueda por número en el inicio
    dispatch(setCuitInvoices({ invoices: [invoice!], totalInvoices: 1, filter: String(invoice!.number) }));
    dispatch(setCurrentInvoice({ invoiceNumber: invoice!._id }));
    navigate(`/viewInvoice?invoiceNumber=${invoice!._id}`);
  };

  const verify = async (sale: Sale) => {
    setErrors([]);
    setMessage('');
    setVerifying(getSaleKey(sale));
    try {
      await verifyInvoice({ user, cuit: cuit.id, invoiceId: sale.invoice!._id! });
      refreshCuit(cuit.id).catch(console.error);
      await loadSales();
    } catch (err) {
      setErrors([getErrorMessage(err, 'No se pudo verificar la factura. Volvé a intentarlo.')]);
    }
    setVerifying('');
  };

  const toggle = (sale: Sale) => {
    const key = getSaleKey(sale);
    setSelected((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));
  };

  const toggleAll = () => setSelected(allSelected ? [] : selectableSales.map(getSaleKey));

  const changeStatus = (value: string) => {
    setStatus(value);
    // No quedan elegidas ventas que ya no se ven
    setSelected([]);
    setVisible(VISIBLE_SALES);
  };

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
      <main className="form-page tiendanube">
        <div className="form-page-content">
          <button type="button" className="form-page-back" onClick={() => navigate('/')}>
            ← Volver a facturas
          </button>
          <header className="form-page-header">
            <div>
              <h1>Ventas de Tiendanube</h1>
              <p>{cuit.fullname} · CUIT {cuit.cuit}</p>
            </div>
          </header>

          {message && <p className="tiendanube-message" role="status">{message}</p>}
          {errors.length > 0 && (
            <div className="form-page-errors" role="alert">
              <ul>{Array.from(new Set(errors)).map((error) => <li key={error}>{error}</li>)}</ul>
            </div>
          )}

          {!data && loading && <Spinner />}
          {!data && !loading && (
            <button type="button" className="form-page-back" onClick={() => { setErrors([]); loadSales(); }}>Reintentar</button>
          )}

          {data && !data.stores.length && (
            <section className="form-page-panel tiendanube-empty">
              <h2>Conectá tu tienda</h2>
              <p>
                Vas a ver acá tus ventas pagadas y elegir cuáles facturar con este CUIT. No se emite ninguna factura
                sin que la confirmes.
              </p>
              <Button className="form-page-submit" onClick={connect}>Conectar Tiendanube</Button>
            </section>
          )}

          {data && data.stores.length > 0 && (
            <>
              <section className="form-page-panel">
                <div className="form-page-fields">
                  <label className="input-container">
                    <span className="input-label">Período</span>
                    <select className="input" value={days} disabled={busy} onChange={(event) => setDays(Number(event.target.value))}>
                      <option value={7}>Últimos 7 días</option>
                      <option value={30}>Últimos 30 días</option>
                      <option value={90}>Últimos 90 días</option>
                    </select>
                  </label>
                  <label className="input-container">
                    <span className="input-label">Estado</span>
                    <select className="input" value={status} disabled={busy} onChange={(event) => changeStatus(event.target.value)}>
                      {statusFilters.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                </div>

                {loading ? <Spinner /> : filteredSales.length > 0 ? (
                  <>
                    {selectableSales.length > 0 && (
                      <label className="tiendanube-select-all">
                        <input type="checkbox" checked={allSelected} disabled={busy} onChange={toggleAll} />
                        Seleccionar las {selectableSales.length} que están listas para facturar
                      </label>
                    )}
                    <ul className="tiendanube-sales">
                      {filteredSales.slice(0, visible).map((sale) => (
                        <SaleRow
                          key={getSaleKey(sale)}
                          sale={sale}
                          showStore={data.stores.length > 1}
                          selected={selected.includes(getSaleKey(sale))}
                          disabled={busy || Boolean(verifying)}
                          verifying={verifying === getSaleKey(sale)}
                          onToggle={() => toggle(sale)}
                          onInvoice={() => openInvoiceForm(sale)}
                          onView={() => viewInvoice(sale)}
                          onVerify={() => verify(sale)}
                        />
                      ))}
                    </ul>
                    {filteredSales.length > visible && (
                      <button type="button" className="form-page-back" onClick={() => setVisible(visible + VISIBLE_SALES)}>
                        Mostrar más ventas ({filteredSales.length - visible})
                      </button>
                    )}
                  </>
                ) : (
                  <p className="tiendanube-hint">
                    {sales.length
                      ? 'No hay ventas con ese estado. Probá con otro.'
                      : 'No hay ventas pagadas en este período. Probá con uno más largo.'}
                  </p>
                )}
              </section>

              {(selectedSales.length > 0 || busy) && (
                <footer className="form-page-panel form-page-footer tiendanube-footer">
                  <div aria-live="polite">
                    <span>{progress ? `Facturando ${progress.done + 1} de ${progress.total}` : 'Total a facturar'}</span>
                    <strong>{formatCurrency(selectedTotal)}</strong>
                    {progress && <p className="tiendanube-hint">Si salís de esta pantalla, no se emiten las que faltan.</p>}
                  </div>
                  <Button className="form-page-submit" disabled={busy} onClick={() => confirmDialog.current?.showModal()}>
                    {busy ? 'Facturando…' : `Facturar seleccionadas (${selectedSales.length})`}
                  </Button>
                </footer>
              )}

              <section className="tiendanube-stores">
                <button type="button" className="form-page-back" disabled={busy} onClick={connect}>Conectar otra tienda</button>
                {data.stores.map((store) => (
                  <button
                    key={store.storeId}
                    type="button"
                    className="tiendanube-disconnect"
                    disabled={busy}
                    onClick={() => { setStoreToDisconnect(store); disconnectDialog.current?.showModal(); }}
                  >
                    Desconectar {store.name}
                  </button>
                ))}
              </section>
            </>
          )}

          <dialog ref={confirmDialog} className="form-page-dialog" aria-labelledby="tiendanube-confirm-title">
            <h2 id="tiendanube-confirm-title">
              {selectedSales.length === 1 ? '¿Emitir 1 factura?' : `¿Emitir ${selectedSales.length} facturas?`}
            </h2>
            <p>
              Suman {formatCurrency(selectedTotal)} y llevan la fecha de hoy, {convertDateToDDMMAAAASeparated(getArgentineToday())}.
              Una vez emitidas, solo se anulan con una nota de crédito.
            </p>
            <div className="form-page-actions">
              <button type="button" className="form-page-secondary" onClick={() => confirmDialog.current?.close()}>Volver</button>
              <Button className="form-page-submit" onClick={invoiceSelected}>Emitir</Button>
            </div>
          </dialog>

          <dialog ref={disconnectDialog} className="form-page-dialog" aria-labelledby="tiendanube-disconnect-title">
            <h2 id="tiendanube-disconnect-title">¿Desconectar {storeToDisconnect?.name}?</h2>
            <p>Vas a dejar de ver sus ventas. Las facturas que ya emitiste se conservan.</p>
            <div className="form-page-actions">
              <button type="button" className="form-page-secondary" onClick={() => disconnectDialog.current?.close()}>Volver</button>
              <button type="button" className="form-page-dialog-confirm" disabled={disconnecting} onClick={disconnect}>
                {disconnecting ? 'Desconectando…' : 'Desconectar tienda'}
              </button>
            </div>
          </dialog>
        </div>
      </main>
    </>
  );
};

export default TiendanubeSales;

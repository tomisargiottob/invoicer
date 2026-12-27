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
import { getDrafts, getSales, invoiceSale, Sale, SaleDraft, SalesResponse, verifyInvoice } from '../../requests/salesRequests';
import { SalesChannel, salesChannelNames } from '../../class/Invoice/types/SalesChannels';
import { getErrorMessage } from '../../requests/userRequest';
import { setActiveCuitAccount, setCuitBalances, setCuitInvoices, setCurrentInvoice, unsetCuitAccount } from '../../store/CuitSlice';
import { isActiveCuit, useAppSelector } from '../../store/store';
import { convertDateToDDMMAAAASeparated, formatCurrency, getArgentineToday } from '../../utils/utils';
import SaleRow, { getSaleKey, isReady, needsDraft } from './SaleRow';

const VISIBLE_SALES = 50;
// De a pocas, para que se vayan completando a la vista
const DRAFTS_PER_REQUEST = 10;

const statusFilters = [
  { value: 'ALL', label: 'Todas' },
  { value: 'NOT_INVOICED', label: 'Sin facturar' },
  { value: 'INVOICED', label: 'Facturadas' },
  { value: 'REJECTED', label: 'Rechazadas' },
  { value: 'PENDING', label: 'En verificación' },
];

const Sales = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const user = useAppSelector((state) => state.user);
  const cuit = useAppSelector((state) => state.cuit);

  const [data, setData] = useState<SalesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [days, setDays] = useState(30);
  const [status, setStatus] = useState('ALL');
  const [channel, setChannel] = useState<SalesChannel | 'ALL'>('ALL');
  const [visible, setVisible] = useState(VISIBLE_SALES);
  const [selected, setSelected] = useState<string[]>([]);
  const [progress, setProgress] = useState<{ done: number, total: number } | null>(null);
  const [message, setMessage] = useState('');
  const [verifying, setVerifying] = useState('');
  const confirmDialog = useRef<HTMLDialogElement>(null);
  const lastRequest = useRef(0);
  const requestedDrafts = useRef(new Set<string>());
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  // Descarta la respuesta si, mientras tanto, se pidió otro período u otro CUIT
  const loadSales = async () => {
    lastRequest.current += 1;
    const request = lastRequest.current;
    requestedDrafts.current.clear();
    setLoading(true);
    try {
      const response = await getSales({ user, cuit: cuit.id, days });
      if (request !== lastRequest.current) return;
      setData(response);
      setErrors((current) => [...current, ...response.errors]);
    } catch (err) {
      if (request !== lastRequest.current) return;
      setErrors((current) => [...current, getErrorMessage(err, 'No se pudieron cargar las ventas. Volvé a intentarlo.')]);
      // Las ventas que quedan a la vista vuelven a pedir los datos que faltan
      setData((current) => current && { ...current });
    }
    setLoading(false);
  };

  // Se detiene si, mientras tanto, se volvieron a pedir las ventas
  const loadDrafts = async (pending: Sale[]) => {
    const request = lastRequest.current;
    for (let start = 0; start < pending.length; start += DRAFTS_PER_REQUEST) {
      const chunk = pending.slice(start, start + DRAFTS_PER_REQUEST);
      let drafts: SaleDraft[];
      try {
        drafts = await getDrafts({ user, cuit: cuit.id, sales: chunk });
      } catch (err) {
        const error = getErrorMessage(err, 'No se pudieron obtener los datos de la venta.');
        drafts = chunk.map(({ channel, accountId, orderId }) => ({ channel, accountId, orderId, error }));
      }
      if (!mounted.current || request !== lastRequest.current) return;
      updateSales(drafts);
    }
  };

  const updateSales = (changes: SaleDraft[]) => {
    const changesByKey = new Map(changes.map((change) => [getSaleKey(change), change]));
    setData((current) => current && {
      ...current,
      sales: current.sales.map((sale) => {
        const change = changesByKey.get(getSaleKey(sale));
        return change ? { ...sale, ...change, customer: change.customer || sale.customer, total: change.total ?? sale.total } : sale;
      }),
    });
  };

  const retryDraft = ({ channel, accountId, orderId }: Sale) => {
    requestedDrafts.current.delete(getSaleKey({ channel, accountId, orderId }));
    updateSales([{ channel, accountId, orderId, error: undefined }]);
  };

  useEffect(() => {
    setData(null);
    setMessage('');
    setChannel('ALL');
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
  const accounts = data?.accounts || [];
  const channels = Array.from(new Set(accounts.map((account) => account.channel)));
  const filteredSales = sales.filter((sale) => (status === 'ALL' || sale.status === status) && (channel === 'ALL' || sale.channel === channel));
  const visibleSales = filteredSales.slice(0, visible);
  const selectableSales = filteredSales.filter(isReady);
  const selectedSales = sales.filter((sale) => selected.includes(getSaleKey(sale)));
  const selectedTotal = selectedSales.reduce((total, sale) => total + sale.total, 0);
  const allSelected = selectableSales.length > 0 && selectableSales.every((sale) => selected.includes(getSaleKey(sale)));
  const busy = Boolean(progress);

  useEffect(() => {
    if (loading) return;
    const pending = visibleSales.filter((sale) => needsDraft(sale) && !sale.error && !requestedDrafts.current.has(getSaleKey(sale)));
    pending.forEach((sale) => requestedDrafts.current.add(getSaleKey(sale)));
    if (pending.length) loadDrafts(pending);
  }, [data, loading, status, channel, visible]);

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
        failures.push(`${salesChannelNames[sale.channel]} #${sale.number}: ${getErrorMessage(err, 'No se pudo facturar.')}`);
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

  const openInvoiceForm = ({ invoiceData, missing = [], review, channel, accountId, orderId, number, paymentIds }: Sale) => {
    navigate('/newInvoice', {
      state: {
        draft: { ...invoiceData, saleOrder: { channel, accountId, orderId, number, paymentIds } },
        missing: review ? [review, ...missing] : missing,
      },
    });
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

  // Las que hay que confirmar se marcan de a una: elegir todas no las suma ni las quita
  const toggleAll = () => {
    const keys = selectableSales.map(getSaleKey);
    setSelected((current) => [...current.filter((key) => !keys.includes(key)), ...(allSelected ? [] : keys)]);
  };

  // No quedan elegidas ventas que ya no se ven
  const resetList = () => {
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
      <main className="form-page sales">
        <div className="form-page-content">
          <button type="button" className="form-page-back" onClick={() => navigate('/')}>
            ← Volver a facturas
          </button>
          <header className="form-page-header">
            <div>
              <h1>Ventas</h1>
              <p>{cuit.fullname} · CUIT {cuit.cuit}</p>
            </div>
            {accounts.length > 0 && (
              <button type="button" className="form-page-back" disabled={busy} onClick={() => navigate('/integrations')}>
                Administrar integraciones
              </button>
            )}
          </header>

          {message && <p className="sales-message" role="status">{message}</p>}
          {errors.length > 0 && (
            <div className="form-page-errors" role="alert">
              <ul>{Array.from(new Set(errors)).map((error) => <li key={error}>{error}</li>)}</ul>
            </div>
          )}

          {!data && loading && <Spinner />}
          {!data && !loading && (
            <button type="button" className="form-page-back" onClick={() => { setErrors([]); loadSales(); }}>Reintentar</button>
          )}

          {data && !accounts.length && (
            <section className="form-page-panel sales-empty">
              <h2>Conectá el lugar donde vendés</h2>
              <p>
                Conectá Tiendanube, Mercado Libre o Mercado Pago para ver acá tus ventas pagadas y elegir cuáles facturar
                con este CUIT. No se emite ninguna factura sin que la confirmes.
              </p>
              <Button className="form-page-submit" onClick={() => navigate('/integrations')}>Ir a Integraciones</Button>
            </section>
          )}

          {data && accounts.length > 0 && (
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
                    <select className="input" value={status} disabled={busy} onChange={(event) => { setStatus(event.target.value); resetList(); }}>
                      {statusFilters.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                  {channels.length > 1 && (
                    <label className="input-container">
                      <span className="input-label">Canal</span>
                      <select
                        className="input"
                        value={channel}
                        disabled={busy}
                        onChange={(event) => { setChannel(event.target.value as SalesChannel | 'ALL'); resetList(); }}
                      >
                        <option value="ALL">Todos</option>
                        {channels.map((value) => <option key={value} value={value}>{salesChannelNames[value]}</option>)}
                      </select>
                    </label>
                  )}
                </div>

                {loading ? <Spinner /> : filteredSales.length > 0 ? (
                  <>
                    {selectableSales.length > 0 && (
                      <label className="sales-select-all">
                        <input type="checkbox" checked={allSelected} disabled={busy} onChange={toggleAll} />
                        Seleccionar las {selectableSales.length} que están listas para facturar
                      </label>
                    )}
                    <ul className="sales-list">
                      {visibleSales.map((sale) => (
                        <SaleRow
                          key={getSaleKey(sale)}
                          sale={sale}
                          showAccount={accounts.filter((account) => account.channel === sale.channel).length > 1}
                          selected={selected.includes(getSaleKey(sale))}
                          disabled={busy || Boolean(verifying)}
                          verifying={verifying === getSaleKey(sale)}
                          onToggle={() => toggle(sale)}
                          onInvoice={() => openInvoiceForm(sale)}
                          onRetry={() => retryDraft(sale)}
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
                  <p className="sales-hint">
                    {sales.length
                      ? 'No hay ventas con esos filtros. Probá con otros.'
                      : 'No hay ventas pagadas en este período. Probá con uno más largo.'}
                  </p>
                )}
              </section>

              {(selectedSales.length > 0 || busy) && (
                <footer className="form-page-panel form-page-footer sales-footer">
                  <div aria-live="polite">
                    <span>{progress ? `Facturando ${progress.done + 1} de ${progress.total}` : 'Total a facturar'}</span>
                    <strong>{formatCurrency(selectedTotal)}</strong>
                    {progress && <p className="sales-hint">Si salís de esta pantalla, no se emiten las que faltan.</p>}
                  </div>
                  <Button className="form-page-submit" disabled={busy} onClick={() => confirmDialog.current?.showModal()}>
                    {busy ? 'Facturando…' : `Facturar seleccionadas (${selectedSales.length})`}
                  </Button>
                </footer>
              )}
            </>
          )}

          <dialog ref={confirmDialog} className="form-page-dialog" aria-labelledby="sales-confirm-title">
            <h2 id="sales-confirm-title">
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
        </div>
      </main>
    </>
  );
};

export default Sales;

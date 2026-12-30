import '../../components/FormPage/index.css';
import '../../components/CatalogPage/index.css';
import './index.css';
import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { InvoiceItem } from '../../class/Invoice/interface/IInvoice';
import { invoiceTypeLabel } from '../../class/Invoice/types/InvoiceTypes';
import StatusTypes from '../../class/Invoice/types/StatusTypes';
import Button from '../../components/Button';
import InvoiceBatchStatus from '../../components/InvoiceBatchStatus';
import Navbar from '../../components/Navbar';
import Spinner from '../../components/Spinner/Spinner';
import toast from '../../components/Toast';
import {
  approveRecurringRuns, discardRecurringRun, getRecurringInvoices, RecurringInvoice, RecurringInvoiceRun, removeRecurringInvoice,
  setRecurringInvoiceActive,
} from '../../requests/recurringRequests';
import { getErrorMessage } from '../../requests/userRequest';
import { setActiveCuitAccount, setInvoicesFilters, unsetCuitAccount } from '../../store/CuitSlice';
import { isActiveCuit, useAppSelector } from '../../store/store';
import useInvoiceBatch from '../../utils/useInvoiceBatch';
import { convertDateToDDMMAAAASeparated2, formatCurrency } from '../../utils/utils';
import { describeSchedule } from './schedule';

// Cada cuánto se consulta mientras se están emitiendo
const POLL_DELAY = 3000;

const progressLabels = {
  QUEUED: 'En espera para emitirse',
  ISSUING: 'Emitiendo…',
  UNCONFIRMED: 'No sabemos si AFIP la emitió. Verificala antes de hacer otra.',
};

const getTotal = (items: InvoiceItem[]) => items.reduce((total, { units, unitValue }) => total + Number(units) * Number(unitValue), 0);

const getDescription = (items: InvoiceItem[]) => items.map(({ description }) => description).join(', ');

type Action =
  | { type: 'approve'; runs: RecurringInvoiceRun[] }
  | { type: 'discard'; run: RecurringInvoiceRun }
  | { type: 'remove'; recurring: RecurringInvoice };

// Lo que se eligió al editar una factura para aprobar. Se confirma acá. Ver RecurringForm.tsx
export interface RequestedAction {
  type: 'approve' | 'discard';
  runId: string;
}

const countInvoices = (count: number) => (count === 1 ? '1 factura' : `${count} facturas`);

const getDialog = (action: Action) => {
  if (action.type === 'approve') {
    const total = action.runs.reduce((sum, { items }) => sum + getTotal(items), 0);
    return {
      title: `¿Emitir ${countInvoices(action.runs.length)} por ${formatCurrency(total)}?`,
      text: `${action.runs.length === 1 ? 'Se emite' : 'Se emiten'} con la fecha de hoy. Una factura emitida solo se anula con una nota de crédito.`,
      confirm: 'Emitir',
    };
  }
  if (action.type === 'discard') {
    return {
      title: `¿Descartar la factura de ${action.run.customerName}?`,
      text: 'No se va a emitir la de esta fecha. Las próximas siguen igual.',
      confirm: 'Descartar',
    };
  }
  return {
    title: `¿Eliminar la factura recurrente de ${action.recurring.customerName}?`,
    text: 'También se descartan las que estén para aprobar. Las que ya emitiste no cambian.',
    confirm: 'Eliminar',
  };
};

const RecurringInvoices = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { requested }: { requested?: RequestedAction } = useLocation().state || {};
  const user = useAppSelector((state) => state.user);
  const cuit = useAppSelector((state) => state.cuit);
  const { batch, track, stop, dismiss } = useInvoiceBatch();

  const [recurringInvoices, setRecurringInvoices] = useState<RecurringInvoice[] | null>(null);
  const [runs, setRuns] = useState<RecurringInvoiceRun[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loadError, setLoadError] = useState('');
  const [action, setAction] = useState<Action>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  const request = { user, cuit: cuit.id };

  const load = async () => {
    setLoadError('');
    try {
      const response = await getRecurringInvoices(request);
      if (!isActiveCuit(request.cuit)) return;
      setRecurringInvoices(response.recurringInvoices);
      setRuns(response.runs);
    } catch (err) {
      if (isActiveCuit(request.cuit)) setLoadError(getErrorMessage(err, 'No se pudieron cargar las facturas recurrentes. Volvé a intentarlo.'));
    }
  };

  useEffect(() => {
    if (!cuit.id) {
      navigate('/');
      return;
    }
    setRecurringInvoices(null);
    setRuns([]);
    setSelected([]);
    load();
  }, [cuit.id]);

  const isIssuing = runs.some(({ status }) => status === 'ISSUING');
  useEffect(() => {
    if (!isIssuing) return;
    const timer = setInterval(load, POLL_DELAY);
    return () => clearInterval(timer);
  }, [isIssuing, cuit.id]);

  // Al terminar una carga cambia lo que falta aprobar
  useEffect(() => {
    if (batch && !batch.active) load();
  }, [batch?.id, batch?.active]);

  const toApprove = runs.filter(({ status }) => status === 'TO_APPROVE');
  const inProgress = runs.filter(({ status }) => status !== 'TO_APPROVE');
  // Las que se eligieron y siguen pendientes
  const chosen = toApprove.filter(({ id }) => selected.includes(id));

  const openDialog = (next: Action) => {
    setAction(next);
    setError('');
    dialog.current?.showModal();
  };

  useEffect(() => {
    const run = requested && toApprove.find(({ id }) => id === requested.runId);
    if (!run) return;
    openDialog(requested.type === 'approve' ? { type: 'approve', runs: [run] } : { type: 'discard', run });
    // Para no volver a preguntarlo al usar "Atrás"
    navigate('.', { replace: true, state: null });
  }, [requested, runs]);

  const onConfirm = async () => {
    if (!action) return;
    setError('');
    setBusy(true);
    try {
      if (action.type === 'approve') {
        const ids = action.runs.map(({ id }) => id);
        track(await approveRecurringRuns({ ...request, ids }));
        setSelected((current) => current.filter((id) => !ids.includes(id)));
      }
      if (action.type === 'discard') await discardRecurringRun({ ...request, id: action.run.id });
      if (action.type === 'remove') await removeRecurringInvoice({ ...request, id: action.recurring.id });
      dialog.current?.close();
      await load();
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo completar la acción. Volvé a intentarlo.'));
    }
    setBusy(false);
  };

  const onToggleActive = async ({ id, active }: RecurringInvoice) => {
    setBusy(true);
    try {
      await setRecurringInvoiceActive({ ...request, id, active: !active });
      await load();
      toast.success(active ? 'La factura recurrente quedó en pausa' : 'La factura recurrente se reanudó');
    } catch (err) {
      toast.error(getErrorMessage(err, 'No se pudo cambiar la factura recurrente. Volvé a intentarlo.'));
    }
    setBusy(false);
  };

  const onVerify = () => {
    dispatch(setInvoicesFilters({ status: StatusTypes.PENDING, origin: '', filter: '' }));
    navigate('/');
  };

  const renderRun = (run: RecurringInvoiceRun) => (
    <span className="catalog-item-info">
      <strong>{run.customerName}</strong>
      <span>{convertDateToDDMMAAAASeparated2(run.scheduledFor)} · {invoiceTypeLabel(run.invoiceType)} · {getDescription(run.items)}</span>
      {run.status !== 'TO_APPROVE' && <span>{progressLabels[run.status]}</span>}
      {run.reason && run.status !== 'UNCONFIRMED' && <span className="recurring-reason">{run.reason}</span>}
    </span>
  );

  const texts = action && getDialog(action);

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
      <main className="form-page recurring">
        <div className="form-page-content">
          <button type="button" className="form-page-back" onClick={() => navigate('/')}>
            ← Volver a facturas
          </button>
          <header className="form-page-header">
            <div>
              <h1>Facturas recurrentes</h1>
              <p>{cuit.fullname} · CUIT {cuit.cuit}</p>
            </div>
            {recurringInvoices && (
              <Button className="form-page-submit" onClick={() => navigate('/recurringInvoices/edit')}>Agregar recurrente</Button>
            )}
          </header>

          {batch && <InvoiceBatchStatus key={batch.id} batch={batch} onStop={stop} onDismiss={dismiss} />}

          {loadError && (
            <section className="form-page-panel catalog-load-error">
              <div className="form-page-errors" role="alert">{loadError}</div>
              <button type="button" className="form-page-secondary" onClick={load}>Volver a intentar</button>
            </section>
          )}
          {!recurringInvoices && !loadError && <Spinner />}

          {toApprove.length > 0 && (
            <section className="form-page-panel" aria-labelledby="recurring-approve-title">
              <h2 id="recurring-approve-title">Para aprobar</h2>
              {toApprove.length > 1 && (
                <label className="recurring-run recurring-select-all">
                  <input
                    type="checkbox"
                    checked={chosen.length === toApprove.length}
                    onChange={({ target }) => setSelected(target.checked ? toApprove.map(({ id }) => id) : [])}
                  />
                  Elegir todas
                </label>
              )}
              <ul className="catalog-list">
                {toApprove.map((run) => (
                  <li key={run.id} className="catalog-item">
                    {toApprove.length > 1 ? (
                      <label className="recurring-run">
                        <input
                          type="checkbox"
                          checked={selected.includes(run.id)}
                          onChange={({ target }) => setSelected((current) => (target.checked ? [...current, run.id] : current.filter((id) => id !== run.id)))}
                        />
                        {renderRun(run)}
                      </label>
                    ) : renderRun(run)}
                    <strong className="recurring-amount">{formatCurrency(getTotal(run.items))}</strong>
                    <button
                      type="button"
                      className="catalog-action"
                      aria-label={`Aprobar la factura de ${run.customerName}`}
                      disabled={Boolean(batch?.active)}
                      onClick={() => openDialog({ type: 'approve', runs: [run] })}
                    >
                      Aprobar
                    </button>
                    <button
                      type="button"
                      className="catalog-action"
                      aria-label={`Editar la factura de ${run.customerName}`}
                      onClick={() => navigate('/recurringInvoices/edit', { state: { run } })}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="catalog-action catalog-remove"
                      aria-label={`Descartar la factura de ${run.customerName}`}
                      onClick={() => openDialog({ type: 'discard', run })}
                    >
                      Descartar
                    </button>
                  </li>
                ))}
              </ul>
              {toApprove.length > 1 && (
                <div className="recurring-approval">
                  <span role="status">
                    {chosen.length
                      ? `${chosen.length === 1 ? '1 elegida' : `${chosen.length} elegidas`} · ${formatCurrency(chosen.reduce((total, { items }) => total + getTotal(items), 0))}`
                      : 'También podés elegir varias y aprobarlas juntas'}
                  </span>
                  <Button
                    className="form-page-submit"
                    disabled={!chosen.length || Boolean(batch?.active)}
                    onClick={() => openDialog({ type: 'approve', runs: chosen })}
                  >
                    Aprobar elegidas
                  </Button>
                </div>
              )}
            </section>
          )}

          {inProgress.length > 0 && (
            <section className="form-page-panel" aria-labelledby="recurring-progress-title">
              <h2 id="recurring-progress-title">En curso</h2>
              <ul className="catalog-list">
                {inProgress.map((run) => (
                  <li key={run.id} className="catalog-item">
                    {renderRun(run)}
                    <strong className="recurring-amount">{formatCurrency(getTotal(run.items))}</strong>
                    {run.status === 'UNCONFIRMED' && (
                      <button type="button" className="catalog-action" onClick={onVerify}>Ver pendientes</button>
                    )}
                    {run.status === 'QUEUED' && (
                      <button
                        type="button"
                        className="catalog-action catalog-remove"
                        aria-label={`Descartar la factura de ${run.customerName}`}
                        onClick={() => openDialog({ type: 'discard', run })}
                      >
                        Descartar
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {recurringInvoices && (
            <section className="form-page-panel">
              {recurringInvoices.length ? <h2>Programadas</h2> : (
                <>
                  <h2>Todavía no tenés facturas recurrentes</h2>
                  <p className="recurring-hint">
                    Sirven para lo que cobrás siempre igual, como un abono. Elegís el cliente, los productos y cada cuánto se factura.
                    En cada fecha se emite sola o queda para que la apruebes.
                  </p>
                </>
              )}
              {recurringInvoices.length > 0 && (
                <ul className="catalog-list">
                  {recurringInvoices.map((recurring) => (
                    <li key={recurring.id} className="catalog-item">
                      <div className="catalog-item-info">
                        <strong>{recurring.customerName}</strong>
                        <span>{invoiceTypeLabel(recurring.invoiceType)} · {getDescription(recurring.items)}</span>
                        <span>{describeSchedule(recurring.schedule)} · {recurring.automatic ? 'Se factura directamente' : 'La aprobás vos'}</span>
                        <span>{recurring.active ? `Próxima: ${convertDateToDDMMAAAASeparated2(recurring.nextDate)}` : 'En pausa'}</span>
                      </div>
                      <strong className="recurring-amount">{formatCurrency(getTotal(recurring.items))}</strong>
                      <button
                        type="button"
                        className="catalog-action"
                        aria-label={`Editar la recurrente de ${recurring.customerName}`}
                        onClick={() => navigate('/recurringInvoices/edit', { state: { recurring } })}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="catalog-action"
                        aria-label={`${recurring.active ? 'Pausar' : 'Reanudar'} la recurrente de ${recurring.customerName}`}
                        disabled={busy}
                        onClick={() => onToggleActive(recurring)}
                      >
                        {recurring.active ? 'Pausar' : 'Reanudar'}
                      </button>
                      <button
                        type="button"
                        className="catalog-action catalog-remove"
                        aria-label={`Eliminar la recurrente de ${recurring.customerName}`}
                        onClick={() => openDialog({ type: 'remove', recurring })}
                      >
                        Eliminar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>

        <dialog ref={dialog} className="form-page-dialog" aria-labelledby="recurring-dialog-title">
          <h2 id="recurring-dialog-title">{texts?.title}</h2>
          <p>{texts?.text}</p>
          {error && <div className="form-page-errors" role="alert">{error}</div>}
          <div className="form-page-actions">
            <button type="button" className="form-page-secondary" onClick={() => dialog.current?.close()}>Volver</button>
            <button
              type="button"
              className={action?.type === 'approve' ? 'button form-page-submit' : 'form-page-dialog-confirm'}
              disabled={busy}
              onClick={onConfirm}
            >
              {texts?.confirm}
            </button>
          </div>
        </dialog>
      </main>
    </>
  );
};

export default RecurringInvoices;

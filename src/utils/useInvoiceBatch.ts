import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import axios from 'axios';
import { getBalances } from '../requests/balanceRequests';
import { dismissBatch, getCurrentBatch, InvoiceBatch, stopBatch } from '../requests/batchRequests';
import { getInvoices } from '../requests/invoiceRequests';
import { setCuitBalances, setCuitInvoices } from '../store/CuitSlice';
import { isActiveCuit, store, useAppSelector } from '../store/store';

const PAGE_SIZE = 10;
const POLL_DELAY = 2000;
const MAX_DELAY = 30000;

// Volver a preguntar no cambia una respuesta como "La sesión venció"
const isTemporary = (error: unknown) => !axios.isAxiosError(error) || !error.response || error.response.status >= 500;

const getListed = () => {
  const { invoicesPage: page, invoicesFilter: filter, invoicesStatus: status, invoicesOrigin: origin } = store.getState().cuit;
  return { page, filter, status, origin };
};

// Las facturas del CUIT activo que se están emitiendo en el backend. Mientras haya, consulta el avance
const useInvoiceBatch = () => {
  const dispatch = useDispatch();
  const user = useAppSelector((state) => state.user);
  const cuitId = useAppSelector((state) => state.cuit.id);
  const [batch, setBatch] = useState<InvoiceBatch | null>(null);
  const [tracked, setTracked] = useState(0);
  // Hasta dónde se actualizaron las facturas
  const lastProgress = useRef('');

  // Se conservan la página y los filtros de la lista. Si cambian mientras tanto, vale lo que pidió el usuario
  const refreshInvoices = async () => {
    const listed = getListed();
    const { invoices, count } = await getInvoices({
      user, cuit: cuitId, skip: (listed.page - 1) * PAGE_SIZE, filter: listed.filter, status: listed.status, origin: listed.origin,
    });
    const current = getListed();
    const hasChanged = current.page !== listed.page || current.filter !== listed.filter || current.status !== listed.status
      || current.origin !== listed.origin;
    if (isActiveCuit(cuitId) && !hasChanged) dispatch(setCuitInvoices({ invoices, totalInvoices: count, ...listed }));
  };

  const refreshBalances = async () => {
    const balances = await getBalances({ user, cuit: cuitId });
    if (isActiveCuit(cuitId)) dispatch(setCuitBalances({ balances }));
  };

  const refresh = ({ id, active, issued, failed }: InvoiceBatch) => {
    const progress = `${id} ${active} ${issued + failed}`;
    if (progress === lastProgress.current) return;
    lastProgress.current = progress;
    if (!issued && !failed) return;
    const { page, filter, status, origin } = getListed();
    // Con las facturas nuevas se correrían las que el usuario está mirando
    if (!active || (page === 1 && !filter && !status && !origin)) refreshInvoices().catch(console.error);
    if (!active) refreshBalances().catch(console.error);
  };

  useEffect(() => {
    setBatch(null);
    lastProgress.current = '';
  }, [cuitId]);

  useEffect(() => {
    if (!cuitId || !user.token) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let delay = POLL_DELAY;
    const poll = async () => {
      try {
        const current = await getCurrentBatch({ user, cuit: cuitId });
        if (cancelled) return;
        delay = POLL_DELAY;
        setBatch(current);
        if (current) refresh(current);
        if (!current?.active) return;
      } catch (error) {
        if (cancelled || !isTemporary(error)) return;
        delay = Math.min(delay * 2, MAX_DELAY);
      }
      timer = setTimeout(poll, delay);
    };
    poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [cuitId, user.token, tracked]);

  // Empieza a consultar el avance de una que se acaba de crear
  const track = (created: InvoiceBatch) => {
    setBatch(created);
    setTracked((current) => current + 1);
  };

  const stop = async () => {
    const stopped = await stopBatch({ user, cuit: cuitId, batchId: batch!.id });
    if (stopped && isActiveCuit(cuitId)) setBatch(stopped);
  };

  const dismiss = async () => {
    await dismissBatch({ user, cuit: cuitId, batchId: batch!.id });
    if (isActiveCuit(cuitId)) setBatch(null);
  };

  return { batch, track, stop, dismiss };
};

export default useInvoiceBatch;

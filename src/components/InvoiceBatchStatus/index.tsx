import '../FormPage/index.css';
import './index.css';
import { useRef, useState } from 'react';
import { InvoiceBatch } from '../../requests/batchRequests';
import { getErrorMessage } from '../../requests/userRequest';

const count = (amount: number, one: string, many: string) => (amount === 1 ? `1 ${one}` : `${amount} ${many}`);

const getTitle = ({ active, status, error, failed, issued, total }: InvoiceBatch) => {
  if (active) return `Facturando ${Math.min(issued + failed + 1, total)} de ${total}`;
  if (error) return 'No pudimos emitir todas las facturas';
  if (status === 'STOPPED') return 'Detuviste la emisión de facturas';
  return failed ? 'Algunas facturas no se emitieron' : 'Se emitieron todas las facturas';
};

const getProgressNote = ({ stopRequested, verifying }: InvoiceBatch) => {
  if (verifying) return 'AFIP no respondió por una factura. En unos minutos le preguntamos si la emitió, para no facturar dos veces.';
  if (stopRequested) return 'Estamos terminando la factura en curso. Las que faltan no se van a emitir.';
  return 'Podés cerrar la página: las facturas se siguen emitiendo.';
};

const getResult = ({ issued, failed, skipped }: InvoiceBatch) => [
  issued ? `${count(issued, 'factura emitida', 'facturas emitidas')}` : 'No se emitió ninguna factura',
  failed && count(failed, 'con error', 'con errores'),
  skipped && count(skipped, 'sin emitir', 'sin emitir'),
].filter(Boolean).join(' · ');

// El avance de las facturas que se emiten juntas y, al terminar, cómo quedaron
const InvoiceBatchStatus = ({ batch, onStop, onDismiss }: {
  batch: InvoiceBatch;
  onStop: () => Promise<void>;
  onDismiss: () => Promise<void>;
}) => {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const { active, stopRequested, issued, failed, total, failures, skippedLabels, source } = batch;

  const send = async (action: () => Promise<void>, fallback: string) => {
    setError('');
    setSending(true);
    try {
      await action();
    } catch (err) {
      setError(getErrorMessage(err, fallback));
    }
    setSending(false);
  };

  const stop = () => {
    dialog.current?.close();
    send(onStop, 'No se pudieron detener las facturas. Volvé a intentarlo.');
  };

  return (
    <section className="form-page-panel invoice-batch" aria-labelledby="invoice-batch-title">
      <div className="invoice-batch-header">
        <div role="status">
          <h2 id="invoice-batch-title">{getTitle(batch)}</h2>
          <p>{active ? getProgressNote(batch) : getResult(batch)}</p>
        </div>
        {active ? (
          <button type="button" className="form-page-secondary" disabled={sending || stopRequested} onClick={() => dialog.current?.showModal()}>
            {stopRequested ? 'Deteniendo…' : 'Detener'}
          </button>
        ) : (
          <button type="button" className="form-page-secondary" disabled={sending} onClick={() => send(onDismiss, 'No se pudo cerrar el resumen. Volvé a intentarlo.')}>
            Cerrar
          </button>
        )}
      </div>

      {active && <progress value={issued + failed} max={total} aria-labelledby="invoice-batch-title" />}
      {error && <div className="form-page-errors" role="alert">{error}</div>}
      {batch.error && <div className="form-page-errors">{batch.error}</div>}

      {failures.length > 0 && (
        <ul className="invoice-batch-failures" aria-label="Facturas con errores">
          {failures.map(({ label, reason }, index) => (
            <li key={index}><strong>{label}:</strong> {reason || 'AFIP no indicó el motivo'}</li>
          ))}
        </ul>
      )}
      {!active && skippedLabels.length > 0 && (
        <details className="invoice-batch-skipped">
          <summary>Ver las que quedaron sin emitir</summary>
          <p>{skippedLabels.join(', ')}</p>
        </details>
      )}
      {!active && source === 'SPREADSHEET' && issued > 0 && issued < total && (
        <p className="invoice-batch-warning">
          Si volvés a subir la planilla, dejá solo las filas que no se emitieron. Las demás se facturarían dos veces.
        </p>
      )}

      {!active && source === 'RECURRING' && issued < total && (
        <p>
          {batch.error
            ? 'Las que se facturan directamente las volvemos a intentar solas durante un día. Las demás quedan para aprobar en Facturas recurrentes.'
            : 'Las que no se emitieron quedan para aprobar en Facturas recurrentes.'}
        </p>
      )}

      <dialog ref={dialog} className="form-page-dialog" aria-labelledby="invoice-batch-stop-title">
        <h2 id="invoice-batch-stop-title">¿Dejar de emitir las facturas que faltan?</h2>
        <p>Las que ya se emitieron siguen siendo válidas: solo se anulan con una nota de crédito.</p>
        <div className="form-page-actions">
          <button type="button" className="form-page-secondary" onClick={() => dialog.current?.close()}>Seguir emitiendo</button>
          <button type="button" className="form-page-dialog-confirm" onClick={stop}>Detener</button>
        </div>
      </dialog>
    </section>
  );
};

export default InvoiceBatchStatus;

import './index.css';
import StatusTypes from '../../class/Invoice/types/StatusTypes';

interface IStatusLabel {
  status?: StatusTypes;
  // Se acreditó entera con notas de crédito
  annulled?: boolean;
}

const labels: Record<StatusTypes, string> = {
  PENDING: 'Pendiente',
  PROCESSING: 'Procesando',
  PROCESSED: 'Procesada',
  REJECTED: 'Rechazada',
};

const StatusLabel = ({ status, annulled }: IStatusLabel) => {
  if (annulled) return <div className="status-label status-label-annulled">Anulada</div>;
  return <div className={`status-label status-label-${status}`}>{status && labels[status]}</div>;
};

export default StatusLabel;

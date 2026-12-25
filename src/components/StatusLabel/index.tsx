import './index.css';
import StatusTypes from '../../class/Invoice/types/StatusTypes';

interface IStatusLabel {
  status?: StatusTypes;
}

const labels: Record<StatusTypes, string> = {
  PENDING: 'Pendiente',
  PROCESSING: 'Procesando',
  PROCESSED: 'Procesada',
  REJECTED: 'Rechazada',
};

const StatusLabel = ({ status }: IStatusLabel) => {
  return <div className={`status-label status-label-${status}`}>{status && labels[status]}</div>;
};

export default StatusLabel;

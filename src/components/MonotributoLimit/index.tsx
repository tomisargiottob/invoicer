import './index.css';
import { faBell } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Link } from 'react-router-dom';
import { LAST_MONOTRIBUTO_CATEGORY, MONOTRIBUTO_LIMITS_SINCE, monotributoLimits } from '../../class/Profile/types/MonotributoCategories';
import { RegisterTypes } from '../../class/Profile/types/RegisterTypes';
import { useAppSelector } from '../../store/store';
import { formatCurrency } from '../../utils/utils';

// Compara lo facturado en los últimos 12 meses con el tope de la categoría del CUIT elegido.
// La categoría es opcional y se indica en los datos del CUIT: sin ella no hay tope ni alertas
const MonotributoLimit = ({ amount }: { amount: number }) => {
  const { id, registerType, monotributoCategory: category, monotributoAlerts: alerts = [] } = useAppSelector((state) => state.cuit);

  if (!id || registerType !== RegisterTypes.MONOTRIBUTO) return null;

  if (!category) {
    return (
      <p className="monotributo-limit">
        <Link to="/editProfile">Indicá tu categoría de Monotributo</Link> para ver cuánto te falta para el tope y recibir alertas.
      </p>
    );
  }

  const limit = monotributoLimits[category];
  const isOver = amount > limit;
  // Las notas de crédito pueden dejar el total en negativo
  const percent = Math.min(Math.max((amount / limit) * 100, 0), 100);
  const reachedPercent = (amount / limit) * 100;
  const isAlerted = !isOver && alerts.some((alert) => alert <= reachedPercent);
  const summary = `${formatCurrency(amount)} de ${formatCurrency(limit)}`;

  return (
    <div className="monotributo-limit">
      <div
        className="monotributo-limit-bar"
        role="meter"
        aria-label={`Facturado respecto del tope de la categoría ${category}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
        aria-valuetext={summary}
      >
        <div className={isOver ? 'monotributo-limit-over' : ''} style={{ width: `${percent}%` }} />
      </div>
      <div className="monotributo-limit-detail">
        <div className="monotributo-limit-summary">
          <p className="monotributo-limit-amount">{summary} (categoría {category})</p>
          <Link
            className="monotributo-limit-settings"
            to="/monotributoAlerts"
            aria-label="Configurar alertas"
            title="Configurar alertas"
          >
            <FontAwesomeIcon icon={faBell} />
          </Link>
        </div>
        <p>Topes de ARCA vigentes desde el {MONOTRIBUTO_LIMITS_SINCE}</p>
      </div>
      {isOver && (
        <p className="monotributo-limit-warning">
          {category === LAST_MONOTRIBUTO_CATEGORY
            ? 'Superaste el tope del Monotributo. Consultá con tu contador.'
            : 'Recategorizar próximo período'}
        </p>
      )}
      {isAlerted && (
        <p className="monotributo-limit-alert">
          Ya facturaste el {Math.floor(reachedPercent)}% del tope de tu categoría.
        </p>
      )}
    </div>
  );
};

export default MonotributoLimit;

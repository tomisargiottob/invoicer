import './index.css';
import { faBell } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Link } from 'react-router-dom';
import { LAST_MONOTRIBUTO_CATEGORY, MONOTRIBUTO_LIMITS_SINCE, monotributoLimits } from '../../class/Profile/types/MonotributoCategories';
import { RegisterTypes } from '../../class/Profile/types/RegisterTypes';
import { CuitAccount } from '../../store/CuitSlice';
import { useAppSelector } from '../../store/store';
import { formatCurrency } from '../../utils/utils';

// Compara lo facturado en los últimos 12 meses con el tope de la categoría del CUIT elegido.
// La categoría es opcional y se indica en los datos del CUIT: sin ella no hay tope ni alertas
const getUsage = ({ id, registerType, monotributoCategory: category, monotributoAlerts: alerts = [] }: CuitAccount, amount: number) => {
  if (!id || registerType !== RegisterTypes.MONOTRIBUTO || !category) return null;
  const limit = monotributoLimits[category];
  // Las notas de crédito pueden dejar el total en negativo
  const percent = Math.max((amount / limit) * 100, 0);
  const isOver = amount > limit;
  return { category, limit, percent, isOver, isAlerted: !isOver && alerts.some((alert) => alert <= percent) };
};

// Va al lado del total facturado
export const MonotributoUsage = ({ amount }: { amount: number }) => {
  const usage = getUsage(useAppSelector((state) => state.cuit), amount);
  if (!usage) return null;
  const { percent, isOver, isAlerted } = usage;
  // Hacia abajo: con 99,97% todavía no se llegó al tope
  const label = (Math.floor(percent * 10) / 10).toLocaleString('es-AR');
  const modifier = (isOver && 'monotributo-usage-over') || (isAlerted && 'monotributo-usage-alert') || '';
  return <span className={`monotributo-usage ${modifier}`}>{label}% utilizado</span>;
};

const MonotributoLimit = ({ amount }: { amount: number }) => {
  const cuit = useAppSelector((state) => state.cuit);
  const usage = getUsage(cuit, amount);

  if (!cuit.id || cuit.registerType !== RegisterTypes.MONOTRIBUTO) return null;

  if (!usage) {
    return (
      <p className="monotributo-limit">
        <Link to="/editProfile">Indicá tu categoría de Monotributo</Link> para ver cuánto te falta para el tope y recibir alertas.
      </p>
    );
  }

  const { category, limit, isOver, isAlerted } = usage;
  const percent = Math.min(usage.percent, 100);
  const summary = `${formatCurrency(amount)} de ${formatCurrency(limit)}`;
  const barClass = (isOver && 'monotributo-limit-over') || (isAlerted && 'monotributo-limit-alerted') || '';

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
        <div className={barClass} style={{ width: `${percent}%` }} />
      </div>
      <div className="monotributo-limit-detail">
        <div>
          <p className="monotributo-limit-amount">
            {isOver ? `Excedido por ${formatCurrency(amount - limit)}` : `Disponible: ${formatCurrency(limit - Math.max(amount, 0))}`}
          </p>
          <p>Tope de la categoría {category}: {formatCurrency(limit)}, vigente desde el {MONOTRIBUTO_LIMITS_SINCE}</p>
        </div>
        <Link className="monotributo-limit-settings" to="/monotributoAlerts">
          <FontAwesomeIcon icon={faBell} />
          Configurar alertas
        </Link>
      </div>
      {isOver && (
        <p className="monotributo-limit-warning">
          {category === LAST_MONOTRIBUTO_CATEGORY
            ? 'Superaste el tope del Monotributo. Consultá con tu contador.'
            : 'Recategorizar próximo período'}
        </p>
      )}
    </div>
  );
};

export default MonotributoLimit;

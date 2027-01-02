import '../../components/FormPage/index.css';
import './index.css';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import MonotributoLimit from '../../components/MonotributoLimit';
import { useAppSelector } from '../../store/store';
import { formatRoundedCurrency, getArgentineToday } from '../../utils/utils';
import BalanceChart, { BalanceMonth } from './BalanceChart';

// El backend devuelve un año hacia atrás desde hoy: el mes actual y los 12 anteriores
const MONTHS_BACK = 12;

type View = 'table' | 'chart';

const VIEWS: { value: View; label: string }[] = [
  { value: 'table', label: 'Tabla' },
  { value: 'chart', label: 'Gráfico' },
];

const ViewBalance = () => {
  const navigate = useNavigate();
  const cuit = useAppSelector((state) => state.cuit)
  const [view, setView] = useState<View>('table');

  useEffect(() => {
    // Al recargar la página se pierde el CUIT elegido
    if (!cuit.id) navigate('/');
  }, [cuit.id, navigate]);

  const today = getArgentineToday();
  const months: BalanceMonth[] = Array.from({ length: MONTHS_BACK + 1 }, (_, monthsAgo) => {
    const month = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - monthsAgo, 1));
    const amount = cuit.balances.reduce((total, balance) => {
      const date = new Date(balance.date);
      return date.getUTCFullYear() === month.getUTCFullYear() && date.getUTCMonth() === month.getUTCMonth()
        ? total + Number(balance.amount)
        : total;
    }, 0);
    return {
      date: month,
      label: month.toLocaleDateString('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
      amount,
      isPartial: monthsAgo === MONTHS_BACK,
    };
  });
  const total = cuit.balances.reduce((sum, balance) => sum + Number(balance.amount), 0);

  return (
    <main className="form-page">
      <div className="form-page-content">
        <button type="button" className="form-page-back" onClick={() => navigate('/')}>
          ← Volver al inicio
        </button>
        <header className="form-page-header">
          <div>
            <h1>Facturación mensual</h1>
            <p>{cuit.fullname} · CUIT {cuit.cuit}</p>
          </div>
        </header>

        <section className="form-page-panel form-page-footer">
          <div>
            <span>Facturado en los últimos 12 meses</span>
            <strong>{formatRoundedCurrency(total)}</strong>
          </div>
          <Link className="form-page-secondary" to="/importBalance">Importar facturación</Link>
          <MonotributoLimit amount={total} />
        </section>

        <section className="form-page-panel">
          <div className="view-balance-heading">
            <h2>Detalle por mes</h2>
            {cuit.balances.length > 0 && (
              <div className="view-balance-views" role="group" aria-label="Ver el detalle como">
                {VIEWS.map(({ value, label }) => (
                  <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)}>
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
          {cuit.balances.length > 0 && view === 'chart' && <BalanceChart months={[...months].reverse()} />}
          {cuit.balances.length > 0 && view === 'table' && (
            <table className="view-balance-table">
              <thead>
                <tr>
                  <th scope="col">Mes</th>
                  <th scope="col">Importe</th>
                </tr>
              </thead>
              <tbody>
                {months.map(({ label, amount, isPartial }) => (
                  <tr key={label} className={amount ? '' : 'view-balance-empty-month'}>
                    <th scope="row">
                      {label}
                      {isPartial && <small> (parcial)</small>}
                    </th>
                    <td>{formatRoundedCurrency(amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {!cuit.balances.length && (
            <p className="view-balance-empty">
              Todavía no hay importes en los últimos 12 meses. Se van a sumar con cada factura que emitas. Si ya venías facturando por otro medio, importá esos importes.
            </p>
          )}
        </section>
      </div>
    </main>
  );
};

export default ViewBalance;

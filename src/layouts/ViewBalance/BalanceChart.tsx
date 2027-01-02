import { useState } from 'react';
import { formatRoundedCurrency } from '../../utils/utils';

export interface BalanceMonth {
  date: Date;
  label: string;
  amount: number;
  isPartial: boolean;
}

const TARGET_INTERVALS = 4;

const formatTick = (value: number) =>
  value.toLocaleString('es-AR', { notation: 'compact', maximumFractionDigits: 2 });

// Marcas en números redondos. Siempre incluyen el cero y bajan de ahí si hay meses negativos (notas de crédito)
const getTicks = (amounts: number[]) => {
  const max = Math.max(0, ...amounts);
  const min = Math.min(0, ...amounts);
  const roughStep = (max - min || TARGET_INTERVALS) / TARGET_INTERVALS;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * magnitude).find((value) => value >= roughStep)
    || 10 * magnitude;
  const first = Math.floor(min / step);
  const last = Math.max(Math.ceil(max / step), first + 1);
  return Array.from({ length: last - first + 1 }, (_, index) => (first + index) * step);
};

// Recibe los meses del más viejo al más nuevo
const BalanceChart = ({ months }: { months: BalanceMonth[] }) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const ticks = getTicks(months.map(({ amount }) => amount));
  const min = ticks[0];
  const range = ticks[ticks.length - 1] - min;
  const toPercent = (value: number) => ((value - min) / range) * 100;
  const zero = toPercent(0);
  const partialMonth = months.find(({ isPartial }) => isPartial);

  const getTooltipSide = (index: number) => {
    if (index < months.length / 3) return 'start';
    return index >= (months.length * 2) / 3 ? 'end' : 'center';
  };

  return (
    <div className="view-balance-chart">
      <div className="view-balance-plot" role="group" aria-label="Importe por mes, del más viejo al más nuevo">
        {ticks.map((tick) => (
          <div
            key={tick}
            className={`view-balance-gridline ${tick === 0 ? 'view-balance-baseline' : ''}`}
            style={{ bottom: `${toPercent(tick)}%` }}
            aria-hidden="true"
          >
            <span>{formatTick(tick)}</span>
          </div>
        ))}
        <div className="view-balance-columns">
          {months.map(({ label, amount, isPartial }, index) => (
            <button
              key={label}
              type="button"
              className="view-balance-column"
              aria-label={`${label}${isPartial ? ' (parcial)' : ''}: ${formatRoundedCurrency(amount)}`}
              onMouseEnter={() => setActiveIndex(index)}
              onMouseLeave={() => setActiveIndex(null)}
              onFocus={() => setActiveIndex(index)}
              onBlur={() => setActiveIndex(null)}
              onClick={() => setActiveIndex(index)}
            >
              {amount !== 0 && (
                <span
                  className={[
                    'view-balance-bar',
                    amount < 0 ? 'view-balance-bar-negative' : '',
                    isPartial ? 'view-balance-bar-partial' : '',
                  ].join(' ')}
                  style={{
                    height: `${(Math.abs(amount) / range) * 100}%`,
                    ...(amount < 0 ? { top: `${100 - zero}%` } : { bottom: `${zero}%` }),
                  }}
                />
              )}
              {activeIndex === index && (
                <span
                  className={`view-balance-tooltip view-balance-tooltip-${getTooltipSide(index)}`}
                  style={{ bottom: `calc(${toPercent(Math.max(amount, 0))}% + 8px)` }}
                >
                  <strong>{formatRoundedCurrency(amount)}</strong>
                  <span>{label}{isPartial && ' (parcial)'}</span>
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="view-balance-months" aria-hidden="true">
        {months.map(({ date, label }, index) => {
          const name = date.toLocaleDateString('es-AR', { month: 'short', timeZone: 'UTC' }).slice(0, 3);
          const isJanuary = date.getUTCMonth() === 0;
          // En mobile no entran dos años seguidos: si el segundo mes es enero, queda solo el de enero
          const isCrowded = index === 0 && months[1]?.date.getUTCMonth() === 0;
          return (
            <span key={label}>
              <span className="view-balance-month-initial">{name.charAt(0)}</span>
              <span className="view-balance-month-name">{name}</span>
              {(index === 0 || isJanuary) && (
                <small className={isCrowded ? 'view-balance-year-crowded' : ''}>{date.getUTCFullYear()}</small>
              )}
            </span>
          );
        })}
      </div>

      <p className="view-balance-note">
        Importes en pesos.
        {partialMonth && ` El primer mes (${partialMonth.label}) es parcial.`}
      </p>
    </div>
  );
};

export default BalanceChart;

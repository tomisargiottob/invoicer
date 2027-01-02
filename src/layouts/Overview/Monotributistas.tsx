import { useState } from 'react';
import { getCategoryFor, MONOTRIBUTO_LIMITS_SINCE } from '../../class/Profile/types/MonotributoCategories';
import type { CuitOverview } from '../../requests/cuitRequests';
import { formatRoundedCurrency } from '../../utils/utils';
import { getClientWhatsAppUrl } from '../../utils/whatsapp';
import ContactDialog from './ContactDialog';
import { ActionCell, CuitCell, OpenCuit, StatusCell } from './CuitCells';
import { getLimitMessage } from './messages';
import { getLimitStatus, getNextRecategorization, Light, LimitStatus, WARNING_PERCENT } from './status';
import TrafficLight from './TrafficLight';

interface MonotributistasProps {
  cuits: CuitOverview[];
  /** Con un solo CUIT en la cuenta es el del usuario: no tiene a quién avisarle */
  isOwnCuit: boolean;
  onOpen: OpenCuit;
}

const labels: Record<Light, string> = { danger: 'Se pasó', warning: 'Cerca del tope', ok: 'En orden' };

// La barra sigue un poco más allá del tope, para que se vea cuando lo pasa
const BAR_PERCENT = 110;

const getHeading = (counts: Record<Light, number>, withoutCategory: number) => {
  const { danger, warning, ok } = counts;
  const missing = withoutCategory > 0 && danger + warning + ok > 0
    ? ` A ${withoutCategory} CUIT ${withoutCategory === 1 ? 'le' : 'les'} falta indicar la categoría.` : '';
  if (danger) {
    const others = warning ? ` ${warning === 1 ? 'Otro está' : `Otros ${warning} están`} cerca del tope.` : '';
    return {
      title: danger === 1 ? '1 CUIT se pasó de categoría' : `${danger} CUIT se pasaron de categoría`,
      detail: `${danger === 1 ? 'Revisalo' : 'Revisalos'} antes de la recategorización de ${getNextRecategorization()}.${others}${missing}`,
    };
  }
  if (warning) {
    return {
      title: warning === 1 ? '1 CUIT está cerca del tope' : `${warning} CUIT están cerca del tope`,
      detail: `Ninguno se pasó de su categoría. La próxima recategorización es en ${getNextRecategorization()}.${missing}`,
    };
  }
  if (ok) return { title: 'Ningún CUIT está cerca del tope', detail: `Todos están por debajo del ${WARNING_PERCENT}% de su categoría.${missing}` };
  return { title: 'Falta indicar la categoría', detail: 'Con la categoría de cada CUIT vas a ver acá cuánto le falta para el tope.' };
};

const BilledCell = ({ billed, status }: { billed: number; status?: LimitStatus }) => {
  if (!status) return <td data-label="Facturado en 12 meses"><strong>{formatRoundedCurrency(billed)}</strong></td>;
  const { light, limit, percent } = status;
  return (
    <td data-label="Facturado en 12 meses">
      <div className="overview-billed">
        <div className="overview-billed-amounts">
          <span><strong>{formatRoundedCurrency(billed)}</strong> <span className="overview-of">de {formatRoundedCurrency(limit)}</span></span>
          <strong>{Math.floor(percent)}%</strong>
        </div>
        {/* Repite lo que ya dice el texto */}
        <div className="overview-bar" aria-hidden="true">
          <div className={`overview-light-${light}`} style={{ width: `${(Math.min(percent, BAR_PERCENT) / BAR_PERCENT) * 100}%` }} />
          <span style={{ left: `${(100 / BAR_PERCENT) * 100}%` }} />
        </div>
      </div>
    </td>
  );
};

const MarginCell = ({ billed, status }: { billed: number; status?: LimitStatus }) => {
  if (!status) return <td className="overview-not-applicable">—</td>;
  const { remaining } = status;
  const matching = getCategoryFor(billed);
  return (
    <td data-label="Margen" className="overview-amount">
      <div>
        {remaining >= 0 ? (
          <><strong>{formatRoundedCurrency(remaining)}</strong><span className="overview-detail">hasta el tope</span></>
        ) : (
          <>
            <strong className="overview-danger">{formatRoundedCurrency(-remaining)} de más</strong>
            <span className="overview-detail">{matching ? `Le corresponde la ${matching}` : 'Queda fuera del Monotributo'}</span>
          </>
        )}
      </div>
    </td>
  );
};

const Monotributistas = ({ cuits, isOwnCuit, onOpen }: MonotributistasProps) => {
  const [filter, setFilter] = useState<Light>();
  // Los más comprometidos primero. Quien no indicó su categoría va al final
  const rows = cuits
    .map((cuit) => ({ cuit, status: getLimitStatus(cuit) }))
    .sort((previous, next) => (next.status?.percent ?? -1) - (previous.status?.percent ?? -1));
  const count = (light: Light) => rows.filter(({ status }) => status?.light === light).length;
  const counts = { danger: count('danger'), warning: count('warning'), ok: count('ok') };
  const heading = getHeading(counts, rows.filter(({ status }) => !status).length);
  const contacts = isOwnCuit ? [] : rows.flatMap(({ cuit, status }) => (
    status && status.light !== 'ok' ? [{ cuit, message: getLimitMessage(cuit, status) }] : []));

  return (
    <>
      <header className="form-page-header overview-heading">
        <div>
          <h1>{heading.title}</h1>
          <p>{heading.detail}</p>
        </div>
        <ContactDialog action="Avisar" contacts={contacts} />
      </header>
      <TrafficLight
        selected={filter}
        onSelect={setFilter}
        options={[
          { light: 'danger', count: counts.danger, title: 'Se pasaron', description: 'Más del 100% del tope' },
          { light: 'warning', count: counts.warning, title: 'Cerca del tope', description: `Entre ${WARNING_PERCENT}% y 100%` },
          { light: 'ok', count: counts.ok, title: 'En orden', description: `Menos del ${WARNING_PERCENT}%` },
        ]}
      />
      <section className="form-page-panel" aria-label="Monotributistas">
        <table className="overview-table">
          <thead>
            <tr>
              <th scope="col">Estado</th>
              <th scope="col">CUIT</th>
              <th scope="col">Categoría</th>
              <th scope="col">Facturado en 12 meses</th>
              <th scope="col" className="overview-amount">Margen</th>
              <th scope="col">Acción</th>
            </tr>
          </thead>
          <tbody>
            {rows.filter(({ status }) => !filter || status?.light === filter).map(({ cuit, status }) => {
              const contact = contacts.find((item) => item.cuit === cuit);
              return (
                <tr key={cuit.id}>
                  <StatusCell light={status?.light} label={status ? labels[status.light] : 'Sin categoría'} />
                  <CuitCell cuit={cuit} onOpen={onOpen} />
                  <td data-label="Categoría">
                    {status
                      ? <span className="overview-category">{status.category}</span>
                      : (
                        <button
                          type="button"
                          className="overview-link"
                          aria-label={`Indicar la categoría de ${cuit.fullname}`}
                          onClick={() => onOpen(cuit, { path: '/editProfile' })}
                        >
                          Indicar
                        </button>
                      )}
                  </td>
                  <BilledCell billed={cuit.billed} status={status} />
                  <MarginCell billed={cuit.billed} status={status} />
                  <ActionCell
                    cuit={cuit}
                    onOpen={onOpen}
                    contact={contact && { label: 'Avisar', url: getClientWhatsAppUrl(cuit.phone, contact.message) }}
                  />
                </tr>
              );
            })}
          </tbody>
        </table>
        <ul className="overview-notes">
          <li>Lo facturado incluye solo lo que emitiste con Facturama y lo que importaste.</li>
          <li>La categoría que corresponde es orientativa: ARCA también tiene en cuenta alquileres, energía y superficie. Topes vigentes desde el {MONOTRIBUTO_LIMITS_SINCE}.</li>
          {contacts.length > 0 && <li>El WhatsApp de cada cliente se agrega en los datos de su CUIT.</li>}
          <li>Los avisos no comprueban la conexión con ARCA en este momento: se comprueba al entrar a cada CUIT.</li>
        </ul>
      </section>
    </>
  );
};

export default Monotributistas;

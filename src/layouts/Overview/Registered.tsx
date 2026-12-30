import { useState } from 'react';
import type { CuitOverview, PurchaseVat, VatReturn } from '../../requests/cuitRequests';
import { convertDateToDDMMAAAASeparated2, formatRoundedCurrency, getArgentineToday } from '../../utils/utils';
import { getClientWhatsAppUrl } from '../../utils/whatsapp';
import ContactDialog from './ContactDialog';
import { ActionCell, CuitCell, OpenCuit, StatusCell } from './CuitCells';
import { getPurchasesMessage } from './messages';
import PurchasesDialog from './PurchasesDialog';
import { compareLights, getPeriodMonth, getVatStatus, Light, URGENT_DAYS } from './status';
import TrafficLight from './TrafficLight';

interface RegisteredProps {
  cuits: CuitOverview[];
  /** Con un solo CUIT en la cuenta es el del usuario: no tiene a quién pedirle las compras */
  isOwnCuit: boolean;
  onOpen: OpenCuit;
  onPurchasesSaved: (cuitId: string, purchases: PurchaseVat) => void;
}

const getHeading = (counts: Record<Light, number>, hasOverdue: boolean, month: string) => {
  const { danger, warning } = counts;
  if (danger) {
    const others = warning
      ? ` ${warning === 1 ? 'A otro también le faltan las compras, pero tiene' : `A otros ${warning} también les faltan las compras, pero tienen`} más tiempo.` : '';
    const verb = hasOverdue ? 'venció o está por vencer' : 'vence';
    return { title: `A ${danger} CUIT ${danger === 1 ? 'le' : 'les'} ${verb} el IVA y faltan compras`, detail: `IVA de ${month}.${others}` };
  }
  if (warning) {
    return { title: `A ${warning} CUIT ${warning === 1 ? 'le' : 'les'} faltan las compras`, detail: `IVA de ${month}. Ninguno vence en los próximos ${URGENT_DAYS} días.` };
  }
  return { title: `Las compras de ${month} están cargadas`, detail: 'Ya podés ver el saldo estimado de cada CUIT.' };
};

const formatDaysLeft = (days: number) => {
  if (days === 0) return 'hoy';
  if (Math.abs(days) === 1) return days > 0 ? 'mañana' : 'ayer';
  return days > 0 ? `en ${days} días` : `hace ${-days} días`;
};

const DueCell = ({ vat }: { vat: VatReturn }) => {
  const { light, daysLeft } = getVatStatus(vat);
  if (!vat.dueDate || daysLeft === null) return <td data-label="Vence"><span className="overview-detail">Sin fecha</span></td>;
  return (
    <td data-label="Vence">
      <div>
        <strong className={light === 'danger' ? 'overview-danger' : ''}>{convertDateToDDMMAAAASeparated2(vat.dueDate)}</strong>
        <span className="overview-detail">{formatDaysLeft(daysLeft)}</span>
      </div>
    </td>
  );
};

// La carga es un instante, no un día guardado como medianoche UTC
const formatLoadDate = (date: string) => new Date(date).toLocaleDateString('es-AR', {
  day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Argentina/Buenos_Aires',
});

const BalanceCell = ({ vat: { sales, purchases } }: { vat: VatReturn }) => {
  if (!purchases?.complete) return <td data-label="Saldo estimado" className="overview-amount"><span className="overview-detail">Sin calcular</span></td>;
  const balance = sales - purchases.amount;
  return (
    <td data-label="Saldo estimado" className="overview-amount">
      <div>
        <strong>{formatRoundedCurrency(Math.abs(balance))}</strong>
        <span className="overview-detail">{balance >= 0 ? 'a pagar' : 'a favor'}</span>
      </div>
    </td>
  );
};

const Registered = ({ cuits, isOwnCuit, onOpen, onPurchasesSaved }: RegisteredProps) => {
  const [filter, setFilter] = useState<Light>();
  const [cuitToLoad, setCuitToLoad] = useState<CuitOverview>();
  const rows = cuits
    .flatMap((cuit) => (cuit.vatReturn ? [{ cuit, vat: cuit.vatReturn, status: getVatStatus(cuit.vatReturn) }] : []))
    .sort((previous, next) => compareLights(previous.status.light, next.status.light)
      || (previous.vat.dueDate ?? '').localeCompare(next.vat.dueDate ?? '')
      || previous.cuit.fullname.localeCompare(next.cuit.fullname, 'es'));
  if (!rows.length) return null;

  const count = (light: Light) => rows.filter(({ status }) => status.light === light).length;
  const counts = { danger: count('danger'), warning: count('warning'), ok: count('ok') };
  const isOverdue = ({ status: { light, daysLeft } }: typeof rows[number]) => light === 'danger' && daysLeft !== null && daysLeft < 0;
  // El período es el mismo para todos
  const { period } = rows[0].vat;
  const isCurrentMonth = getArgentineToday().toISOString().startsWith(period);
  const heading = getHeading(counts, rows.some(isOverdue), getPeriodMonth(period));
  const contacts = isOwnCuit ? [] : rows
    .filter(({ status }) => status.light !== 'ok')
    .map((row) => ({ cuit: row.cuit, message: getPurchasesMessage(row.cuit, row.vat, isOverdue(row)) }));
  // Al cargar las compras del último CUIT de un estado, el filtro quedaría sin filas
  const activeFilter = filter && counts[filter] ? filter : undefined;

  return (
    <>
      <header className="form-page-header overview-heading">
        <div>
          <h1>{heading.title}</h1>
          <p>{heading.detail}</p>
        </div>
        <ContactDialog action="Pedir compras" contacts={contacts} />
      </header>
      <TrafficLight
        selected={activeFilter}
        onSelect={setFilter}
        options={[
          { light: 'danger', count: counts.danger, title: 'Vencen ya', description: `En ${URGENT_DAYS} días o menos, sin compras` },
          { light: 'warning', count: counts.warning, title: 'Faltan compras', description: `Vencen en más de ${URGENT_DAYS} días` },
          { light: 'ok', count: counts.ok, title: 'Listos', description: 'Ventas y compras cargadas' },
        ]}
      />
      <section className="form-page-panel" aria-label="Responsables inscriptos">
        <table className="overview-table">
          <thead>
            <tr>
              <th scope="col">Estado</th>
              <th scope="col">CUIT</th>
              <th scope="col">Vence</th>
              <th scope="col" className="overview-amount">IVA ventas</th>
              <th scope="col" className="overview-amount">IVA compras</th>
              <th scope="col" className="overview-amount">Saldo estimado</th>
              <th scope="col">Acción</th>
            </tr>
          </thead>
          <tbody>
            {rows.filter(({ status }) => !activeFilter || status.light === activeFilter).map(({ cuit, vat, status }) => {
              const contact = contacts.find((item) => item.cuit === cuit);
              return (
                <tr key={cuit.id}>
                  <StatusCell light={status.light} label={status.label} />
                  <CuitCell cuit={cuit} onOpen={onOpen} />
                  <DueCell vat={vat} />
                  <td data-label="IVA ventas" className="overview-amount">{formatRoundedCurrency(vat.sales)}</td>
                  <td data-label="IVA compras" className="overview-amount">
                    <div>
                      {vat.purchases ? formatRoundedCurrency(vat.purchases.amount) : <span className="overview-detail">Sin cargar</span>}
                      {vat.purchases && !vat.purchases.complete && (
                        <span className="overview-detail">hasta el {formatLoadDate(vat.purchases.updatedAt)}</span>
                      )}
                      <button
                        type="button"
                        className="overview-link"
                        aria-label={`${vat.purchases ? 'Cambiar' : 'Cargar'} el IVA compras de ${cuit.fullname}`}
                        onClick={() => setCuitToLoad(cuit)}
                      >
                        {vat.purchases ? 'Cambiar' : 'Cargar'}
                      </button>
                    </div>
                  </td>
                  <BalanceCell vat={vat} />
                  <ActionCell
                    cuit={cuit}
                    onOpen={onOpen}
                    contact={contact && { label: 'Pedir compras', url: getClientWhatsAppUrl(cuit.phone, contact.message) }}
                  />
                </tr>
              );
            })}
          </tbody>
        </table>
        <ul className="overview-notes">
          <li>El saldo es el IVA de ventas menos el de compras. No incluye retenciones, percepciones ni saldos a favor anteriores.</li>
          <li>El IVA de ventas es el de las facturas emitidas con Facturama en {getPeriodMonth(period)}, menos las notas de crédito. No incluye la facturación importada.</li>
          {isCurrentMonth && <li>El mes de {getPeriodMonth(period)} todavía no terminó: cuando termine, volvé a cargar las compras.</li>}
          <li>Vencimientos según la agenda de ARCA y la terminación del CUIT. Pueden cambiar.</li>
          {contacts.length > 0 && <li>El WhatsApp de cada cliente se agrega en los datos de su CUIT.</li>}
          <li>Los avisos no comprueban la conexión con ARCA en este momento: se comprueba al entrar a cada CUIT.</li>
        </ul>
      </section>
      {cuitToLoad && (
        <PurchasesDialog
          key={cuitToLoad.id}
          cuit={cuitToLoad}
          period={period}
          onSaved={(purchases) => onPurchasesSaved(cuitToLoad.id, purchases)}
          onClose={() => setCuitToLoad(undefined)}
        />
      )}
    </>
  );
};

export default Registered;

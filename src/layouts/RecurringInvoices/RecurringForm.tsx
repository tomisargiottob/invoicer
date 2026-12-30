import '../../components/FormPage/index.css';
import './index.css';
import { FormEvent, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { InvoiceItem } from '../../class/Invoice/interface/IInvoice';
import InvoiceTypes, { invoiceTypeLabel } from '../../class/Invoice/types/InvoiceTypes';
import { isVatConditionAllowed, vatConditionLabel } from '../../class/Invoice/types/VatConditions';
import { RegisterTypes } from '../../class/Profile/types/RegisterTypes';
import Autocomplete from '../../components/Autocomplete';
import DateField from '../../components/DateField';
import Input from '../../components/Input';
import Spinner from '../../components/Spinner/Spinner';
import toast from '../../components/Toast';
import { Customer, getCatalog, Product } from '../../requests/catalogRequests';
import { RecurringInvoice, RecurringInvoiceRun, saveRecurringInvoice, updateRecurringRun } from '../../requests/recurringRequests';
import { getErrorMessage } from '../../requests/userRequest';
import { useAppSelector } from '../../store/store';
import { convertDateToDDMMAAAASeparated, formatCurrency, getArgentineToday } from '../../utils/utils';
import ItemCreation from '../NewInvoice/ItemCreation';
import type { RequestedAction } from '.';
import { getFirstDate, getNextDate, MAX_INTERVAL, Schedule, weekdays } from './schedule';

const LIST_PATH = '/recurringInvoices';
// Los límites se repiten en el backend (services/invoiceDesign.js)
const MAX_NOTE_LENGTH = 300;
const MAX_NOTE_LINES = 4;
const MAX_MAIL_LENGTH = 1000;
const PREVIEW_DATES = 3;

const toInputDate = (date: Date) => date.toISOString().substring(0, 10);

const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

// Crea o edita una recurrente. Con `run`, cambia solo la factura de esa fecha
const RecurringForm = () => {
  const navigate = useNavigate();
  const { recurring, run }: { recurring?: RecurringInvoice; run?: RecurringInvoiceRun } = useLocation().state || {};
  const saved = run ?? recurring;
  const user = useAppSelector((state) => state.user);
  const cuit = useAppSelector((state) => state.cuit);
  const today = getArgentineToday();
  const isMonotributo = cuit.registerType === RegisterTypes.MONOTRIBUTO;

  const [catalog, setCatalog] = useState<{ customers: Customer[]; products: Product[] }>();
  const [loadError, setLoadError] = useState('');
  const [customerId, setCustomerId] = useState(saved?.customer);
  const [customerName, setCustomerName] = useState(saved?.customerName ?? '');
  const [invoiceType, setInvoiceType] = useState<InvoiceTypes | ''>(saved?.invoiceType ?? (isMonotributo ? InvoiceTypes.C : ''));
  // Copia los ítems: ItemCreation los modifica. Sin ninguno, agrega uno vacío
  const [items, setItems] = useState<InvoiceItem[]>(() => (saved?.items ?? []).map((item, id) => ({ ...item, id })));

  const [unit, setUnit] = useState<Schedule['unit']>(recurring?.schedule.unit ?? 'MONTH');
  const [interval, setIntervalLength] = useState(recurring?.schedule.interval ?? 1);
  const [weekday, setWeekday] = useState(recurring?.schedule.unit === 'WEEK' ? recurring.schedule.weekday : today.getUTCDay());
  const [monthDay, setMonthDay] = useState(recurring?.schedule.unit === 'MONTH' ? recurring.schedule.monthDay : today.getUTCDate());
  // La de una que estuvo en pausa puede haber pasado
  const [startDate, setStartDate] = useState(() => {
    const nextDate = recurring ? new Date(recurring.nextDate) : today;
    return toInputDate(nextDate < today ? today : nextDate);
  });
  const [automatic, setAutomatic] = useState(recurring?.automatic ?? false);

  const [mailTo, setMailTo] = useState(saved?.mailTo ?? '');
  const [footerNote, setFooterNote] = useState(saved?.footerNote ?? '');
  const [mailMessage, setMailMessage] = useState(saved?.mailMessage ?? '');
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoadError('');
    try {
      const request = { user, cuit: cuit.id };
      const [customers, products] = await Promise.all([
        getCatalog({ ...request, type: 'customers' }),
        getCatalog({ ...request, type: 'products' }),
      ]);
      setCatalog({ customers, products });
    } catch (err) {
      setLoadError(getErrorMessage(err, 'No se pudieron cargar tus clientes y productos. Volvé a intentarlo.'));
    }
  };

  useEffect(() => {
    // Al recargar la página se pierde el CUIT elegido
    if (cuit.id) load();
    else navigate('/');
  }, [cuit.id]);

  if (!cuit.id) return null;

  const customer = catalog?.customers.find(({ id }) => id === customerId);

  const selectCustomer = (id: string) => {
    const { name, email, vatCondition } = catalog!.customers.find((item) => item.id === id)!;
    setCustomerId(id);
    setCustomerName(name);
    // Aunque no tenga: el correo del cliente anterior no puede recibir esta factura
    setMailTo(email);
    if (!isMonotributo) setInvoiceType(isVatConditionAllowed(vatCondition, InvoiceTypes.A) ? InvoiceTypes.A : InvoiceTypes.B);
  };

  const schedule: Schedule = unit === 'WEEK' ? { unit, interval, weekday } : { unit, interval, monthDay };
  const dates = [getFirstDate(schedule, new Date(startDate))];
  while (dates.length < PREVIEW_DATES) dates.push(getNextDate(schedule, dates[dates.length - 1]));
  const startsToday = dates[0].getTime() === today.getTime();

  const total = items.reduce((sum, item) => sum + Number(item.units || 0) * Number(item.unitValue || 0), 0);
  const hasMail = Boolean(mailTo.trim());

  // Las reglas se repiten en el backend (services/recurringInvoiceService.js)
  const validate = () => {
    const found = [];
    if (!customer) found.push('Elegí un cliente de la lista.');
    if (!invoiceType) found.push('Elegí el tipo de factura.');
    if (customer && invoiceType && !isVatConditionAllowed(customer.vatCondition, invoiceType)) {
      found.push(`La ${invoiceTypeLabel(invoiceType)} no corresponde a un cliente con condición ${vatConditionLabel(customer.vatCondition)}.`);
    }
    if (items.some(({ description }) => !description?.trim())) found.push('Cada ítem debe tener una descripción.');
    if (items.some(({ units }) => !(Number(units) > 0))) found.push('Cada ítem debe tener una cantidad de unidades.');
    if (items.some(({ unitValue }) => !(Number(unitValue) > 0))) found.push('Cada ítem debe tener un valor unitario.');
    if (!run && new Date(startDate) < today) found.push('La fecha desde la que se factura no puede ser anterior a hoy.');
    if (hasMail && !isEmail(mailTo.trim())) found.push('El correo electrónico no es válido.');
    if (footerNote.trim().split('\n').length > MAX_NOTE_LINES) found.push(`El mensaje al pie de la factura puede tener hasta ${MAX_NOTE_LINES} renglones.`);
    return found;
  };

  // La lista pide la confirmación
  const requestAction = (type: RequestedAction['type']) => {
    const requested: RequestedAction = { type, runId: run!.id };
    navigate(LIST_PATH, { state: { requested } });
  };

  const save = async ({ approve = false } = {}) => {
    const found = validate();
    setErrors(found);
    if (found.length) return;
    setSaving(true);
    try {
      const request = { user, cuit: cuit.id };
      const data = {
        customer: customerId!,
        invoiceType: invoiceType as InvoiceTypes,
        items: items.map(({ product, description, units, unitValue, iva }) => ({
          product, description, units: Number(units), unitValue: Number(unitValue), iva: String(iva),
        })),
        mailTo: mailTo.trim(),
        footerNote,
        mailMessage: hasMail ? mailMessage : '',
      };
      if (run) await updateRecurringRun({ ...request, id: run.id, data });
      else await saveRecurringInvoice({ ...request, id: recurring?.id, data: { ...data, schedule, automatic, startDate } });
      if (approve) {
        requestAction('approve');
        return;
      }
      navigate(LIST_PATH);
      toast.success(run ? 'La factura se guardó' : 'La factura recurrente se guardó');
    } catch (err) {
      setErrors([getErrorMessage(err, 'No se pudo guardar. Volvé a intentarlo.')]);
      setSaving(false);
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    save();
  };

  const getTitle = () => {
    if (run) return `Editar factura del ${convertDateToDDMMAAAASeparated(new Date(run.scheduledFor))}`;
    return recurring ? 'Editar factura recurrente' : 'Nueva factura recurrente';
  };

  return (
    <main className="form-page recurring">
      <form className="form-page-content" onSubmit={onSubmit} noValidate>
        <button type="button" className="form-page-back" onClick={() => navigate(LIST_PATH)}>
          ← Volver a facturas recurrentes
        </button>
        <header className="form-page-header">
          <div>
            <h1>{getTitle()}</h1>
            <p>{cuit.fullname} · CUIT {cuit.cuit}</p>
            {run && <p>Los cambios valen solo para esta factura.</p>}
          </div>
        </header>

        {loadError && (
          <section className="form-page-panel">
            <div className="form-page-errors" role="alert">{loadError}</div>
            <button type="button" className="form-page-secondary" onClick={load}>Volver a intentar</button>
          </section>
        )}
        {!catalog && !loadError && <Spinner />}

        {catalog && !catalog.customers.length && (
          <section className="form-page-panel">
            <h2>Primero agregá un cliente</h2>
            <p className="recurring-hint">
              Las facturas recurrentes usan los datos de tu lista de clientes. <Link to="/customers">Ir a Clientes</Link>
            </p>
          </section>
        )}

        {catalog && catalog.customers.length > 0 && (
          <>
            <section className="form-page-panel">
              <h2>Cliente</h2>
              <div className="form-page-fields">
                <Autocomplete
                  label="Nombre o razón social"
                  placeholder="Elegí un cliente"
                  options={catalog.customers.map(({ id, name, document }) => ({ id, label: name, detail: document || 'Sin documento' }))}
                  value={customerName}
                  onChange={(name) => {
                    setCustomerName(name);
                    setCustomerId(undefined);
                  }}
                  onSelect={selectCustomer}
                />
                {isMonotributo ? (
                  <Input label="Tipo" value={invoiceTypeLabel(InvoiceTypes.C)} readOnly />
                ) : (
                  <label className="input-container">
                    <span className="input-label">Tipo</span>
                    <select className="input" value={invoiceType} onChange={({ target }) => setInvoiceType(target.value as InvoiceTypes)}>
                      <option value="" disabled>Elegí un tipo</option>
                      <option value={InvoiceTypes.A}>Factura A</option>
                      <option value={InvoiceTypes.B}>Factura B</option>
                    </select>
                  </label>
                )}
              </div>
              <p className="form-page-hint">
                {customer ? `${vatConditionLabel(customer.vatCondition)}. ` : ''}
                Si cambiás sus datos en Clientes, {run ? 'esta factura sale con los nuevos' : 'las próximas facturas salen con los nuevos'}.
              </p>
            </section>

            <section className="form-page-panel">
              <h2>Ítems</h2>
              <ItemCreation items={items} setItems={setItems} products={catalog.products} tracksProducts={!run} />
            </section>

            {!run && (
              <>
                <section className="form-page-panel">
                  <h2>Cada cuánto</h2>
                  <div className="form-page-fields">
                    <label className="input-container">
                      <span className="input-label">Cada</span>
                      <select className="input" value={interval} onChange={({ target }) => setIntervalLength(Number(target.value))}>
                        {Array.from({ length: MAX_INTERVAL }, (_, index) => index + 1).map((value) => <option key={value} value={value}>{value}</option>)}
                      </select>
                    </label>
                    <label className="input-container">
                      <span className="input-label">Período</span>
                      <select className="input" value={unit} onChange={({ target }) => setUnit(target.value as Schedule['unit'])}>
                        <option value="WEEK">{interval === 1 ? 'Semana' : 'Semanas'}</option>
                        <option value="MONTH">{interval === 1 ? 'Mes' : 'Meses'}</option>
                      </select>
                    </label>
                    {unit === 'WEEK' ? (
                      <label className="input-container">
                        <span className="input-label">Los días</span>
                        <select className="input" value={weekday} onChange={({ target }) => setWeekday(Number(target.value))}>
                          {/* La semana se muestra desde el lunes */}
                          {[1, 2, 3, 4, 5, 6, 0].map((value) => <option key={value} value={value}>{weekdays[value]}</option>)}
                        </select>
                      </label>
                    ) : (
                      <label className="input-container">
                        <span className="input-label">El día</span>
                        <select className="input" value={monthDay} onChange={({ target }) => setMonthDay(Number(target.value))}>
                          {Array.from({ length: 31 }, (_, index) => index + 1).map((value) => <option key={value} value={value}>{value}</option>)}
                        </select>
                      </label>
                    )}
                    <DateField label="A partir del" value={startDate} onChange={setStartDate} />
                  </div>
                  <p className="form-page-hint" role="status">
                    Próximas facturas: <strong>{dates.map(convertDateToDDMMAAAASeparated).join(', ')}</strong>.
                    {startsToday && ' La primera es la de hoy, desde las 8.'}
                    {unit === 'MONTH' && monthDay > 28 && ' En los meses que no tienen ese día, se usa el último.'}
                  </p>
                </section>

                <section className="form-page-panel">
                  <fieldset className="recurring-options">
                    <legend>Cuando llega la fecha</legend>
                    <label>
                      <input type="radio" name="automatic" checked={!automatic} onChange={() => setAutomatic(false)} />
                      <span>
                        <strong>Dejar pendiente para que la apruebe</strong>
                        <span>Te avisamos en Facturama y por correo. La podés revisar y cambiar antes de emitirla.</span>
                      </span>
                    </label>
                    <label>
                      <input type="radio" name="automatic" checked={automatic} onChange={() => setAutomatic(true)} />
                      <span>
                        <strong>Facturar directamente</strong>
                        <span>Se emite sola. Una factura emitida solo se anula con una nota de crédito.</span>
                      </span>
                    </label>
                  </fieldset>
                </section>
              </>
            )}

            <section className="form-page-panel">
              <h2>Mensajes</h2>
              <div className="form-page-fields">
                <label className="input-container" style={{ gridColumn: '1 / -1' }}>
                  <span className="input-label">Mensaje al pie de la factura (opcional)</span>
                  <textarea
                    className="input recurring-message"
                    maxLength={MAX_NOTE_LENGTH}
                    placeholder="Por ejemplo, tu alias para transferencias"
                    value={footerNote}
                    onChange={({ target }) => setFooterNote(target.value)}
                  />
                </label>
                <p className="recurring-hint" style={{ gridColumn: '1 / -1' }}>
                  {footerNote.length} de {MAX_NOTE_LENGTH} caracteres, en hasta {MAX_NOTE_LINES} renglones. Los emojis no se imprimen.
                  Si tenés una nota en “Diseño de factura”, sale debajo de ella.
                </p>
                <Input
                  label="Correo del cliente (opcional)"
                  type="email"
                  placeholder="cliente@ejemplo.com"
                  containerStyle={{ gridColumn: '1 / -1' }}
                  value={mailTo}
                  onChange={({ target }) => setMailTo(target.value)}
                />
                <p className="recurring-hint" style={{ gridColumn: '1 / -1' }}>
                  Si lo completás, le enviamos {run ? 'la' : 'cada'} factura en PDF cuando AFIP la apruebe.
                  {!run && ' Si después cambia, actualizalo también acá.'}
                </p>
                {hasMail && (
                  <>
                    <label className="input-container" style={{ gridColumn: '1 / -1' }}>
                      <span className="input-label">Mensaje del correo (opcional)</span>
                      <textarea
                        className="input recurring-message"
                        maxLength={MAX_MAIL_LENGTH}
                        placeholder="Por ejemplo, ¡gracias por confiar en nosotros!"
                        value={mailMessage}
                        onChange={({ target }) => setMailMessage(target.value)}
                      />
                    </label>
                    <p className="recurring-hint" style={{ gridColumn: '1 / -1' }}>
                      Va después del saludo y antes de los datos de la factura. {mailMessage.length} de {MAX_MAIL_LENGTH} caracteres.
                    </p>
                  </>
                )}
              </div>
            </section>

            {errors.length > 0 && (
              <div className="form-page-errors" role="alert">
                <ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul>
              </div>
            )}

            <footer className="form-page-panel form-page-footer">
              <div>
                <span>Total de {run ? 'la factura' : 'cada factura, con los precios de hoy'}</span>
                <strong>{formatCurrency(total)}</strong>
              </div>
              {run ? (
                <div className="form-page-actions">
                  <button type="button" className="form-page-secondary recurring-discard" disabled={saving} onClick={() => requestAction('discard')}>
                    Descartar
                  </button>
                  <button type="submit" className="form-page-secondary" disabled={saving}>Guardar</button>
                  <button type="button" className="button form-page-submit" disabled={saving} onClick={() => save({ approve: true })}>
                    Guardar y aprobar
                  </button>
                </div>
              ) : (
                <button type="submit" className="button form-page-submit" disabled={saving}>
                  {saving ? 'Guardando…' : 'Guardar'}
                </button>
              )}
            </footer>
          </>
        )}
      </form>
    </main>
  );
};

export default RecurringForm;

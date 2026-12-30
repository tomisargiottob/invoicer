import '../../components/FormPage/index.css';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import Button from '../../components/Button';
import DateField from '../../components/DateField';
import Input from '../../components/Input';
import toast from '../../components/Toast';
import ValidationException from '../../class/Invoice/Exceptions/ValidationException';
import Invoice from '../../class/Invoice/Invoice';
import StatusTypes from '../../class/Invoice/types/StatusTypes';
import InvoiceTypes, { invoiceTypeLabel } from '../../class/Invoice/types/InvoiceTypes';
import { CUIT_DOCUMENT_TYPE, DNI_DOCUMENT_TYPE, FINAL_CONSUMER_DOCUMENT_TYPE, FINAL_CONSUMER_RECIPIENT } from '../../class/Invoice/types/DocumentTypes';
import { allowsFinalConsumer, getDefaultVatCondition, getVatConditions, isVatConditionAllowed, vatConditionLabel } from '../../class/Invoice/types/VatConditions';
import { useAppSelector } from '../../store/store';
import { createInvoice, getInvoices, getNextInvoiceNumber } from '../../requests/invoiceRequests';
import { setCuitBalances, setCuitInvoices } from '../../store/CuitSlice';
import { getBalances } from '../../requests/balanceRequests';
import ItemCreation from '../NewInvoice/ItemCreation';
import InvoiceItems, { getInvoiceTotal } from '../ViewInvoice/InvoiceItems';
import { DataList, getDocumentLabel } from '../ViewInvoice';
import { convertDateToDDMMAAAASeparated, formatCurrency, getArgentineToday } from '../../utils/utils';

const documentTypes = [DNI_DOCUMENT_TYPE, CUIT_DOCUMENT_TYPE, FINAL_CONSUMER_DOCUMENT_TYPE];

const EditExistInvoice = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [number, setNumber] = useState(0);
  const [invoiceType, setInvoiceType] = useState<InvoiceTypes | null>(null)
  const [date, setDate] = useState(getArgentineToday);
  const [destinatary, setDestinatary] = useState('');
  const [destinataryDocumentType, setDestinataryDocumentType] = useState('');
  const [destinataryDocument, setDestinataryDocument] = useState('');
  const [destinataryVatCondition, setDestinataryVatCondition] = useState<number | undefined>();
  const [items, setItems] = useState<any[]>([{
    id: 0,
    description: '',
    iva: 0,
    unitValue: 0,
    units: 0,
  }])
  const [errors, setErrors] = useState<Array<string> | null>(null);
  const [disabled, setDisabled] = useState(false);
  const [isPartial, setIsPartial] = useState(false);
  const isFinalConsumer = destinataryDocumentType === FINAL_CONSUMER_DOCUMENT_TYPE
  // Lo que se muestra es lo que se envía. Lo escrito a mano se conserva por si cambia de opción
  const recipient = isFinalConsumer ? FINAL_CONSUMER_RECIPIENT : { destinatary, destinataryDocument }

  const invoiceNumber = params.getAll('invoiceNumber')[0];
  const isCredit = Boolean(params.getAll('credit')[0]);

  const dispatch = useDispatch()
  const cuit = useAppSelector((state) => state.cuit)
  const user = useAppSelector((state) => state.user)
  // Comprobante del que se toman los datos
  const invoice = cuit.invoices.find(({ _id }) => _id === cuit.currentInvoice)

  useEffect(() => {
    // Al recargar la página se pierden las facturas cargadas
    if (!invoice) {
      navigate('/');
    } else {
      const wasFinalConsumer = invoice.destinataryDocumentType === FINAL_CONSUMER_DOCUMENT_TYPE
      setDestinatary(wasFinalConsumer ? '' : invoice.destinatary);
      setInvoiceType(isCredit ? getCreditInvoice(invoice.invoiceType) : invoice.invoiceType )
      // La nota de crédito se emite hoy. Al rehacer un comprobante rechazado se conserva su fecha
      // Las facturas viejas pueden tener hora: se envía el día que se muestra
      setDate(isCredit ? getArgentineToday() : new Date(new Date(invoice.date).toISOString().substring(0, 10)))
      setDestinataryDocument(wasFinalConsumer ? '' : invoice.destinataryDocument);
      setDestinataryDocumentType(
        documentTypes.includes(invoice.destinataryDocumentType) ? invoice.destinataryDocumentType : CUIT_DOCUMENT_TYPE
      );
      setDestinataryVatCondition(isVatConditionAllowed(invoice.destinataryVatCondition, invoice.invoiceType)
        ? invoice.destinataryVatCondition
        : getDefaultVatCondition(invoice.destinataryDocumentType, invoice.invoiceType))
      // Copia los ítems: ItemCreation los modifica
      setItems(invoice.items.map((item) => ({ ...item })))
    }
  }, [invoiceNumber, navigate]);

  useEffect(() => {
    
    const searchInvoiceNumber = async () => {
      if (
        !cuit.tokenExpires ||
        new Date(cuit?.tokenExpires) <= new Date()
      ) {
        navigate('/');
      }
      if(invoiceType) {
        try {
          const data = await getNextInvoiceNumber({user, cuit: cuit.id, invoiceType})
          setNumber(
            Number(
              data.nextInvoiceNumber
            )
          );
        } catch (err: any) {
          setErrors([err.response?.data?.message || 'No se pudo obtener el número de factura. Volvé a intentarlo.'])
        }
      }
    };

    searchInvoiceNumber();
  }, [navigate, invoiceType]);

  const getCreditInvoice = (invoiceType: InvoiceTypes) => {
    if (invoiceType === InvoiceTypes.A) return InvoiceTypes.NOTA_CREDITO_A;
    if (invoiceType === InvoiceTypes.B) return InvoiceTypes.NOTA_CREDITO_B;
    if (invoiceType === InvoiceTypes.C) return InvoiceTypes.NOTA_CREDITO_C;

    return InvoiceTypes.NOTA_CREDITO_C;
  };

  // Una nota de crédito rechazada también se puede volver a generar, sin pasar por "credit"
  const isCreditNote = isCredit || Boolean(invoice?.invoiceType.startsWith('NOTA'));
  // La nota de crédito va al mismo destinatario que la factura
  const isRecipientLocked = isCreditNote || isFinalConsumer;
  // Las facturas viejas no tienen la condición frente al IVA: hay que poder elegirla
  const isVatConditionMissing = !isVatConditionAllowed(invoice?.destinataryVatCondition, invoice?.invoiceType);
  const isVatConditionToChoose = isVatConditionMissing && !isFinalConsumer;
  // La factura original pudo emitirse con otro punto de venta
  const originalSalePoint = invoice?.issuer?.salePoint ?? cuit.salePoint;
  const documentName = isCreditNote ? 'nota de crédito' : 'factura';
  // Anular es acreditar la factura entera: no hay nada que completar. Con una parte ya acreditada, hay que elegir el resto
  const isAnnulment = isCredit && !isPartial && !invoice?.creditedAmount;
  const total = items.reduce((sum, item) => sum + item.unitValue * item.units, 0);

  const createNewInvoice = async () => {
    try {
      setErrors(null);
      setDisabled(true);
      const newInvoice = new Invoice({
        number,
        date: date,
        ...recipient,
        destinataryDocumentType,
        // La nota de crédito repite los datos de la factura
        destinataryAddress: isCreditNote ? invoice?.destinataryAddress ?? '' : '',
        ...(isCreditNote && { startDate: invoice?.startDate, endDate: invoice?.endDate }),
        destinataryVatCondition,
        items,
        status: StatusTypes.PENDING,
        // Al rehacer una nota de crédito rechazada, la factura es la que acreditaba esa nota
        asociatedInvoice: isCredit ? invoice?.number : invoice?.asociatedInvoice,
        ...(isCreditNote && {
          asociatedSalePoint: isCredit ? originalSalePoint : invoice?.asociatedSalePoint ?? originalSalePoint,
        }),
        invoiceType: invoiceType!,
        version: 'v2'
      });
      await createInvoice({ user, cuit: cuit.id, invoice: newInvoice })
      if (isAnnulment) toast.success(`Anulamos la ${invoiceTypeLabel(invoice!.invoiceType)} N° ${invoice!.number}`);
      navigate('/');
      const response = await getInvoices({ user, cuit: cuit.id })
      dispatch(setCuitInvoices({invoices: response.invoices, totalInvoices: response.count}))
      const balances = await getBalances({user, cuit: cuit.id})
      dispatch(setCuitBalances({balances}))
    } catch (error: any) {
      setDisabled(false);
      if (error instanceof ValidationException) {
        setErrors(error.getDetailedErrors());
      } else {
        // Sin respuesta no se sabe si AFIP la emitió
        setErrors([error.response?.data?.message || `No pudimos confirmar si la ${documentName} se emitió. Revisá la lista antes de volver a intentarlo.`])
      }
    }
  };

  if (!invoice) return null;

  const vatConditionField = (
    <label className="input-container" style={{ gridColumn: '1 / -1' }}>
      <span className="input-label">Condición frente al IVA</span>
      <select
        className="input"
        value={destinataryVatCondition || ''}
        disabled={isFinalConsumer || (isCreditNote && !isVatConditionMissing)}
        onChange={(event) => setDestinataryVatCondition(Number(event.target.value))}
      >
        <option value="" disabled>Elegí una condición</option>
        {getVatConditions(invoiceType).map(({ code, label }) => (
          <option key={code} value={code}>{label}</option>
        ))}
      </select>
    </label>
  );

  return (
    <main className="form-page">
      <div className="form-page-content">
        <button
          type="button"
          className="form-page-back"
          onClick={() => navigate(`/viewInvoice?invoiceNumber=${invoice._id}`)}
        >
          ← Volver al comprobante
        </button>
        <header className="form-page-header">
          <div>
            <h1>{isAnnulment ? 'Anular factura' : `Nueva ${documentName}`}</h1>
            <p>{cuit.fullname} · CUIT {cuit.cuit}</p>
            <p>
              {!isAnnulment && (isCredit ? 'Sobre la ' : 'A partir de la ')}{invoiceTypeLabel(invoice.invoiceType)} N°{' '}
              {String(invoice.number).padStart(8, '0')}
            </p>
          </div>
          <p className="form-page-number">
            {isCreditNote ? 'Nota de crédito' : 'Factura'} N°{' '}
            <strong>{number ? number.toString().padStart(8, '0') : '—'}</strong>
          </p>
        </header>

        {isAnnulment ? (
          <>
            <section className="form-page-panel">
              <h2>Ya completamos todo por vos</h2>
              <p>
                AFIP no permite borrar una factura aprobada. Para anularla se emite una nota de crédito por el mismo importe,
                con fecha de hoy. Revisá los datos y confirmá: no se puede deshacer.
              </p>
            </section>
            <section className="form-page-panel">
              <h2>Nota de crédito</h2>
              <DataList
                data={[
                  ['Tipo', invoiceType ? invoiceTypeLabel(invoiceType) : ''],
                  ['Fecha', convertDateToDDMMAAAASeparated(date)],
                  ['Destinatario', invoice.destinatary],
                  ['Documento', getDocumentLabel(invoice)],
                  ['Condición frente al IVA', isVatConditionToChoose ? undefined : vatConditionLabel(destinataryVatCondition)],
                  ['Domicilio', invoice.destinataryAddress],
                  ['Período facturado desde', invoice.startDate && convertDateToDDMMAAAASeparated(invoice.startDate)],
                  ['Período facturado hasta', invoice.endDate && convertDateToDDMMAAAASeparated(invoice.endDate)],
                ]}
              />
              {isVatConditionToChoose && (
                <>
                  <p className="form-page-hint">Solo falta un dato que esta factura no tenía. Elegí la condición de tu cliente:</p>
                  {vatConditionField}
                </>
              )}
            </section>
            <section className="form-page-panel">
              <h2>Ítems</h2>
              <InvoiceItems invoice={invoice} />
            </section>
          </>
        ) : (
          <>
            <section className="form-page-panel">
              <h2>Comprobante</h2>
              <div className="form-page-fields">
                <Input label="Tipo" value={invoiceType ? invoiceTypeLabel(invoiceType) : ''} readOnly />
                <DateField
                  label="Fecha"
                  value={date.toISOString().substring(0, 10)}
                  onChange={(value) => setDate(new Date(value))}
                />
              </div>
            </section>

            <section className="form-page-panel">
              <h2>Destinatario</h2>
              <div className="form-page-fields">
                <Input
                  label="Nombre o razón social"
                  containerStyle={{ gridColumn: '1 / -1' }}
                  onChange={(event) => setDestinatary(event.target.value)}
                  value={recipient.destinatary}
                  disabled={isRecipientLocked}
                />
                <label className="input-container">
                  <span className="input-label">Tipo de documento</span>
                  <select
                    className="input"
                    value={destinataryDocumentType}
                    disabled={isCreditNote}
                    onChange={(event) => {
                      setDestinataryDocumentType(event.target.value);
                      // Al pasar de DNI a CUIT no puede quedar "Consumidor Final" sin que lo elijan
                      setDestinataryVatCondition(getDefaultVatCondition(event.target.value, invoiceType));
                    }}
                  >
                    <option value={DNI_DOCUMENT_TYPE}>DNI</option>
                    <option value={CUIT_DOCUMENT_TYPE}>CUIT</option>
                    {allowsFinalConsumer(invoiceType) && (
                      <option value={FINAL_CONSUMER_DOCUMENT_TYPE}>Consumidor Final</option>
                    )}
                  </select>
                </label>
                <Input
                  label="Número de documento"
                  onChange={(event) => setDestinataryDocument(event.target.value)}
                  value={recipient.destinataryDocument}
                  disabled={isRecipientLocked}
                />
                {vatConditionField}
              </div>
              {isCreditNote && (
                <p className="form-page-hint">
                  Es el mismo de la factura original y no se puede cambiar.
                  {isVatConditionToChoose && ' Revisá la condición frente al IVA, que esa factura no tenía.'}
                </p>
              )}
            </section>

            <section className="form-page-panel">
              <h2>Ítems</h2>
              <ItemCreation items={items} setItems={setItems} />
              {isCredit && Boolean(invoice.creditedAmount) && (
                <p className="form-page-hint">
                  Ya acreditaste {formatCurrency(invoice.creditedAmount!)} de esta factura. Dejá en los ítems solo lo que falta
                  anular: {formatCurrency(getInvoiceTotal(invoice) - invoice.creditedAmount!)}.
                </p>
              )}
            </section>
          </>
        )}

        {errors && (
          <div className="form-page-errors" role="alert">
            <ul>
              {Array.from(new Set(errors)).map((errorItem) => (
                <li key={errorItem}>{errorItem}</li>
              ))}
            </ul>
          </div>
        )}

        <footer className="form-page-panel form-page-footer">
          <div>
            <span>Total de la {documentName}</span>
            <strong>{formatCurrency(total)}</strong>
          </div>
          {isAnnulment ? (
            <div className="form-page-actions">
              <button
                type="button"
                className="form-page-secondary view-invoice-secondary"
                disabled={disabled}
                onClick={() => setIsPartial(true)}
              >
                Anular solo una parte
              </button>
              {/* Sin número todavía no se puede emitir */}
              <button type="button" className="form-page-dialog-confirm" disabled={disabled || !number} onClick={createNewInvoice}>
                {disabled ? 'Anulando…' : 'Anular factura'}
              </button>
            </div>
          ) : (
            <Button className="form-page-submit" onClick={createNewInvoice} disabled={disabled}>
              {disabled ? 'Creando…' : `Crear ${documentName}`}
            </Button>
          )}
        </footer>
      </div>
    </main>
  );
};

export default EditExistInvoice;

import '../../components/FormPage/index.css';
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from '../../components/Toast';
import Button from '../../components/Button';
import ErrorMessage from '../../components/ErrorMessage';
import DateField from '../../components/DateField';
import Input from '../../components/Input';
import Autocomplete from '../../components/Autocomplete';
import ValidationException from '../../class/Invoice/Exceptions/ValidationException';
import Invoice from '../../class/Invoice/Invoice';
import StatusTypes from '../../class/Invoice/types/StatusTypes';
import InvoiceTypes, { invoiceTypeLabel } from '../../class/Invoice/types/InvoiceTypes';
import { CUIT_DOCUMENT_TYPE, DNI_DOCUMENT_TYPE, FINAL_CONSUMER_DOCUMENT_TYPE, FINAL_CONSUMER_RECIPIENT } from '../../class/Invoice/types/DocumentTypes';
import { allowsFinalConsumer, getDefaultVatCondition, getVatConditions, isVatConditionAllowed } from '../../class/Invoice/types/VatConditions';
import React from 'react'
import { useAppSelector } from '../../store/store';
import { createInvoice, getInvoices, getNextInvoiceNumber } from '../../requests/invoiceRequests';
import { setCuitBalances, setCuitInvoices } from '../../store/CuitSlice';
import { useDispatch } from 'react-redux';
import { getBalances } from '../../requests/balanceRequests';
import { RegisterTypes, defaultInvoiceType } from '../../class/Profile/types/RegisterTypes';
import ItemCreation from './ItemCreation';
import { getArgentineToday } from '../../utils/utils';
import { Customer, Product, getCatalog } from '../../requests/catalogRequests';
import { NewInvoiceState } from './duplicateInvoice';
import { salesChannelNames } from '../../class/Invoice/types/SalesChannels';

const NewInvoice = () => {
  const navigate = useNavigate();
  // Datos de una venta o de la factura que se duplica, si se llegó desde ahí
  const { draft, unidentifiedName: draftName = '', missing = [] }: NewInvoiceState = useLocation().state || {};
  const saleOrder = draft?.saleOrder;
  const returnPath = saleOrder ? '/sales' : '/';
  const [number, setNumber] = useState(0);
  const [invoiceType, setInvoiceType] = useState<InvoiceTypes | null>(draft?.invoiceType || null)
  const [date, setDate] = useState<Date>(getArgentineToday);
  const [destinatary, setDestinatary] = useState(draft?.destinatary || '');
  const [destinataryDocumentType, setDestinataryDocumentType] = useState(draft ? draft.destinataryDocumentType || '' : FINAL_CONSUMER_DOCUMENT_TYPE);
  const [destinataryDocument, setDestinataryDocument] = useState(draft?.destinataryDocument || '');
  const [destinataryVatCondition, setDestinataryVatCondition] = useState<number | undefined>(draft?.destinataryVatCondition);
  // El cliente que se eligió de la lista
  const [customerId, setCustomerId] = useState<string>();
  // Nombre del cliente guardado que no tiene documento
  const [unidentifiedName, setUnidentifiedName] = useState(draftName);
  const [mailTo, setMailTo] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  // Quien compra en una tienda suele hacerlo una sola vez
  const [saveToCatalog, setSaveToCatalog] = useState(!saleOrder);
  const [errors, setErrors] = useState<Array<string> | null>(null);
  const [disabled, setDisabled] = useState(false);
  const cuit = useAppSelector((state) => state.cuit)
  const isFinalConsumer = destinataryDocumentType === FINAL_CONSUMER_DOCUMENT_TYPE
  // Lo que se muestra es lo que se envía. Lo escrito a mano se conserva por si cambia de opción
  const recipient = isFinalConsumer
    ? { ...FINAL_CONSUMER_RECIPIENT, destinatary: unidentifiedName || FINAL_CONSUMER_RECIPIENT.destinatary }
    : { destinatary, destinataryDocument }

  // Copia los ítems: ItemCreation los modifica
  const [items, setItems] = useState<any[]>(draft?.items.map((item, id) => ({ ...item, id })) || [{
    id: 0,
    description: '',
    iva: cuit.vat || 0,
    unitValue: 0,
    units: 0,
  }])

  const user = useAppSelector((state) => state.user)
  const dispatch = useDispatch()
  useEffect(() => {
    if(cuit.registerType === RegisterTypes.MONOTRIBUTO && !invoiceType) {
      setInvoiceType(defaultInvoiceType[cuit.registerType])
    }
  },[cuit])
  useEffect(() => {
    const searchInvoiceNumber = async () => {
      try {
        if(invoiceType) {
          const data = await getNextInvoiceNumber({user, cuit: cuit.id, invoiceType: invoiceType || defaultInvoiceType[cuit.registerType]  })
          setNumber(
            data.nextInvoiceNumber
          );
        }
      } catch (err: any) {
        toast.error(err.message);
        console.error(err);
      }
    };
    if(invoiceType || cuit.registerType === RegisterTypes.MONOTRIBUTO) {
      searchInvoiceNumber();
    }
  }, [invoiceType]);

  useEffect(() => {
    if (!cuit.id) return;
    const loadCatalog = async () => {
      try {
        const request = { user, cuit: cuit.id }
        const [customerList, productList] = await Promise.all([
          getCatalog({ ...request, type: 'customers' }),
          getCatalog({ ...request, type: 'products' }),
        ])
        setCustomers(customerList)
        setProducts(productList)
      } catch (err) {
        console.error(err);
        toast.error('No pudimos cargar tus clientes y productos. Podés escribir los datos igual.');
      }
    };
    loadCatalog();
  }, [cuit.id]);

  const changeDestinatary = (name: string) => {
    setDestinatary(name)
    setUnidentifiedName('')
    // Con otro nombre es otro cliente
    setCustomerId(undefined)
    // Escribir un nombre es identificar al cliente: falta su documento
    if (isFinalConsumer && name) {
      setDestinataryDocumentType('')
      setDestinataryDocument('')
      setDestinataryVatCondition(undefined)
    }
  }

  const selectCustomer = (id: string) => {
    const customer = customers.find((item) => item.id === id)!
    setCustomerId(id)
    setDestinatary(customer.name)
    setUnidentifiedName(customer.document ? '' : customer.name)
    // La factura A no admite clientes sin documento: hay que completarlo
    const isDocumentMissing = !customer.document && invoiceType && !allowsFinalConsumer(invoiceType)
    setDestinataryDocumentType(isDocumentMissing ? '' : customer.documentType)
    setDestinataryDocument(customer.document)
    // Sin tipo de factura se conserva: se revisa al elegirlo
    setDestinataryVatCondition(!invoiceType || isVatConditionAllowed(customer.vatCondition, invoiceType)
      ? customer.vatCondition
      : getDefaultVatCondition(customer.documentType, invoiceType))
    // Aunque no tenga: el correo del cliente anterior no puede recibir esta factura
    setMailTo(customer.email)
  }

  useEffect(() => {
    if (isFinalConsumer && invoiceType && !allowsFinalConsumer(invoiceType)) setDestinataryDocumentType('')
    // Conserva lo elegido si sigue siendo válido para el tipo de factura
    setDestinataryVatCondition((current) => isVatConditionAllowed(current, invoiceType)
      ? current
      : getDefaultVatCondition(destinataryDocumentType, invoiceType))
  }, [invoiceType])

  const invoiceTotal = useMemo(() => {
    return items.reduce((total, item) => {
      total += item.unitValue * item.units
      return total
    },0)
  },[items])
  const addInvoice = async () => {
    try {
      setErrors(null);
      setDisabled(true);
      const invoice = new Invoice({
        number,
        date,
        ...recipient,
        destinataryDocumentType,
        destinataryAddress: '',
        destinataryVatCondition,
        items,
        invoiceType: invoiceType!,
        status: StatusTypes.PENDING,
        saleOrder,
        mailTo: mailTo.trim() || undefined,
        version: 'v2'
      });

      const { mailError } = await createInvoice({user, cuit: cuit.id, invoice, saveToCatalog, customerId})
      setDisabled(false)
      navigate(returnPath);
      if (mailError) {
        toast.error(mailError);
      }
      const response = await getInvoices({ user, cuit: cuit.id })
      dispatch(setCuitInvoices({invoices: response.invoices, totalInvoices: response.count}))
      const balances = await getBalances({user, cuit: cuit.id})
      dispatch(setCuitBalances({balances}))
    } catch (error: any) {
      setDisabled(false)
      if (error instanceof ValidationException) {
        setErrors(error.getDetailedErrors());
      } else {
        // Sin respuesta no se sabe si AFIP la emitió
        setErrors([error.response?.data?.message || 'No pudimos confirmar si la factura se emitió. Revisá la lista antes de volver a intentarlo.'])
      }
    }
  };
  return (
    <main className="form-page">
      <div className="form-page-content">
        <button type="button" className="form-page-back" onClick={() => navigate(returnPath)}>
          ← {saleOrder ? 'Volver a las ventas' : 'Volver a facturas'}
        </button>
        <header className="form-page-header">
          <div>
            <h1>Nueva factura</h1>
            <p>{cuit.fullname} · CUIT {cuit.cuit}</p>
            {saleOrder && <p>Venta #{saleOrder.number} de {salesChannelNames[saleOrder.channel]}</p>}
          </div>
          <p className="form-page-number">
            Factura N° <strong>{number ? number.toString().padStart(8, '0') : '—'}</strong>
          </p>
        </header>

        {missing.length > 0 && (
          <section className="form-page-panel">
            <h2>Para completar</h2>
            <ul style={{ margin: 0, paddingLeft: 20 }}>
              {missing.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </section>
        )}

        <section className="form-page-panel">
          <h2>Comprobante</h2>
          <div className="form-page-fields">
            {cuit.registerType === RegisterTypes.RESPONSABLE_INSCRIPTO ? (
              <label className="input-container">
                <span className="input-label">Tipo</span>
                <select
                  className="input"
                  value={invoiceType || ''}
                  onChange={(event) => setInvoiceType(event.target.value as InvoiceTypes)}
                >
                  <option value="" disabled>Elegí un tipo</option>
                  <option value={InvoiceTypes.A}>Factura A</option>
                  <option value={InvoiceTypes.B}>Factura B</option>
                </select>
              </label>
            ) : (
              <Input label="Tipo" value={invoiceTypeLabel(InvoiceTypes.C)} readOnly />
            )}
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
            <Autocomplete
              label="Nombre o razón social"
              containerStyle={{ gridColumn: '1 / -1' }}
              placeholder={isFinalConsumer
                ? `${FINAL_CONSUMER_RECIPIENT.destinatary} (${customers.length ? 'o elegí un cliente' : 'o escribí un nombre'})`
                : customers.length ? 'Elegí un cliente o escribí uno nuevo' : undefined}
              options={customers.map(({ id, name, document }) => ({ id, label: name, detail: document || 'Sin documento' }))}
              onChange={changeDestinatary}
              onSelect={selectCustomer}
              // Vacío y habilitado: así se puede elegir un cliente sin cambiar antes el tipo de documento
              value={isFinalConsumer ? unidentifiedName : destinatary}
            />
            <label className="input-container">
              <span className="input-label">Tipo de documento</span>
              <select
                className="input"
                value={destinataryDocumentType}
                onChange={(event) => {
                  setDestinataryDocumentType(event.target.value)
                  // Al pasar de DNI a CUIT no puede quedar "Consumidor Final" sin que lo elijan
                  setDestinataryVatCondition(getDefaultVatCondition(event.target.value, invoiceType))
                }}
              >
                <option value="" disabled>Elegí un tipo</option>
                <option value={DNI_DOCUMENT_TYPE}>DNI</option>
                <option value={CUIT_DOCUMENT_TYPE}>CUIT</option>
                {(!invoiceType || allowsFinalConsumer(invoiceType)) && (
                  <option value={FINAL_CONSUMER_DOCUMENT_TYPE}>Consumidor Final</option>
                )}
              </select>
            </label>
            <Input
              label="Número de documento"
              onChange={(event) => setDestinataryDocument(event.target.value)}
              value={recipient.destinataryDocument}
              disabled={isFinalConsumer}
            />
            <label className="input-container" style={{ gridColumn: '1 / -1' }}>
              <span className="input-label">Condición frente al IVA</span>
              <select
                className="input"
                value={(invoiceType && destinataryVatCondition) || ''}
                disabled={!invoiceType || isFinalConsumer}
                onChange={(event) => setDestinataryVatCondition(Number(event.target.value))}
              >
                <option value="" disabled>
                  {invoiceType ? 'Elegí una condición' : 'Elegí primero el tipo de factura'}
                </option>
                {getVatConditions(invoiceType).map(({ code, label }) => (
                  <option key={code} value={code}>{label}</option>
                ))}
              </select>
            </label>
            <Input
              label="Correo del cliente (opcional)"
              type="email"
              placeholder="cliente@ejemplo.com"
              containerStyle={{ gridColumn: '1 / -1' }}
              onChange={(event) => setMailTo(event.target.value)}
              value={mailTo}
            />
          </div>
          <p className="form-page-hint">Si lo completás, le enviamos la factura en PDF cuando AFIP la apruebe.</p>
        </section>

        <section className="form-page-panel">
          <h2>Ítems</h2>
          <ItemCreation items={items} setItems={setItems} products={products}></ItemCreation>
        </section>

        <label className="form-page-panel form-page-checkbox">
          <input type="checkbox" checked={saveToCatalog} onChange={(event) => setSaveToCatalog(event.target.checked)} />
          Guardar cliente y productos para la próxima
        </label>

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
            <span>Total de la factura</span>
            <strong>$ {invoiceTotal.toLocaleString('es-AR')}</strong>
          </div>
          <Button className="form-page-submit" onClick={addInvoice} disabled={disabled}>
            {disabled ? 'Creando…' : 'Crear factura'}
          </Button>
        </footer>
      </div>
    </main>
  );
};

export default NewInvoice;

import '../../components/FormPage/index.css';
import './index.css';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { useEffect, useState } from 'react';
import Button from '../../components/Button';
import FileField from '../../components/FileField';
import StatusTypes from '../../class/Invoice/types/StatusTypes';
import ValidationException from '../../class/Invoice/Exceptions/ValidationException';
import React from 'react'
import { useAppSelector } from '../../store/store';
import { createInvoice, getInvoices, getNextInvoiceNumber } from '../../requests/invoiceRequests';
import { getBalances } from '../../requests/balanceRequests';
import { useDispatch } from 'react-redux';
import Invoice from '../../class/Invoice/Invoice';
import { setCuitBalances, setCuitInvoices, updateInvoiceStatus } from '../../store/CuitSlice';
import {v4 as uuid} from 'uuid'
import { RegisterTypes, registerTypeInvoices } from '../../class/Profile/types/RegisterTypes';
import { formatCurrency, getArgentineToday } from '../../utils/utils';
import createSampleSpreadsheet from '../../demo/sampleSpreadsheet';
import { demoProfile } from '../../demo/session';
import parseInvoiceRows, { InvoiceRow, ParsedInvoice } from './parseInvoiceRows';

const MAX_VISIBLE_ERRORS = 10;

const ImportInvoices = () => {
  const navigate = useNavigate();
  const [number, setNumber] = useState<{[k:string]: number}>({});
  const [numberError, setNumberError] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [parsedInvoices, setParsedInvoices] = useState<ParsedInvoice[]>([]);
  const [fileName, setFileName] = useState('');
  const [saveToCatalog, setSaveToCatalog] = useState(false);
  const dispatch = useDispatch()

  const user = useAppSelector((state) => state.user)
  const cuit = useAppSelector((state) => state.cuit)

  useEffect(() => {

    const searchInvoiceNumber = async () => {
      if (
        !cuit.tokenExpires ||
        new Date(cuit?.tokenExpires) <= new Date()
      ) {
        navigate('/');
        return;
      }
      const invoicesNumbers: {[k:string]: number} = {}
      try {
        for (const invoiceType of registerTypeInvoices[cuit.registerType]) {
          const data = await getNextInvoiceNumber({user, cuit: cuit.id, invoiceType: invoiceType})
          invoicesNumbers[invoiceType] = data.nextInvoiceNumber
        }
      } catch (err: any) {
        setNumberError(err.response?.data?.message || 'No se pudo obtener el número de factura. Volvé al inicio y entrá de nuevo.')
        return
      }
      setNumber(
        invoicesNumbers
      );
    };

    searchInvoiceNumber();
  }, [cuit, navigate]);

  const createOneInvoice = async (invoice: Invoice, errors: {[k:string]: number}) => {
    try {
      dispatch(updateInvoiceStatus({id: invoice._id!, status: StatusTypes.PROCESSING}))
      if(errors[invoice.invoiceType]) {
        invoice.number-=errors[invoice.invoiceType]
      }
      await createInvoice({user, cuit: cuit.id, invoice, saveToCatalog})
      dispatch(updateInvoiceStatus({id: invoice._id!, status: StatusTypes.PROCESSED}))
    } catch (err) {
      if(!errors[invoice.invoiceType]) {
        errors[invoice.invoiceType] = 0
      }
      errors[invoice.invoiceType] +=1
      dispatch(updateInvoiceStatus({id: invoice._id!, status: StatusTypes.REJECTED}))
    }
  }

  const createInvoices = async () => {
    if (!parsedInvoices.length) {
      // Si la planilla tenía errores, se siguen mostrando esos
      if (!errors.length) setErrors(['Subí la planilla con las facturas que querés crear.']);
      return;
    }
    try {
      setErrors([]);
      const rows = parsedInvoices.map((invoice) => ({ ...invoice, date: invoice.date || getArgentineToday() }))
      rows.sort((prev, next) => prev.date.getTime() - next.date.getTime())
      const dataFormatted = rows.reduce((invoices: {[k:string]:Array<Invoice>}, row) => {
        if(!invoices[row.invoiceType]) {
          invoices[row.invoiceType] = []
        }
        invoices[row.invoiceType].push(new Invoice({
          ...row,
          _id: uuid(),
          number: +number[row.invoiceType] + invoices[row.invoiceType].length,
          status: StatusTypes.PENDING,
          version: 'v2'
        }));
        return invoices
      },{});
      dispatch(setCuitInvoices({ invoices: [...Object.values(dataFormatted).flat().reverse(), ...cuit.invoices], totalInvoices: cuit.totalInvoices + Object.values(dataFormatted).flat().length }))

      navigate('/');
      const allInvoices = Object.values(dataFormatted).flat()
      allInvoices.sort((prev, next) => {
        const prevValue = (prev.date as Date).getTime()
        const nextValue = (next.date as Date).getTime()
        if(prevValue === nextValue) {
          return 0
        }
        if(prevValue < nextValue) {
          return -1
        } else {
          return 1
        }
      })
      const errors = {};
      for (const invoice of allInvoices) {
        await createOneInvoice(invoice, errors)
      }
      const response = await getInvoices({ user, cuit: cuit.id })
      dispatch(setCuitInvoices({ invoices: response.invoices, totalInvoices: response.count as number }))
      const balances = await getBalances({user, cuit: cuit.id})
      dispatch(setCuitBalances({balances}))
    } catch (error) {
      if (error instanceof ValidationException) {
        setErrors(Array.from(new Set(error.getDetailedErrors())));
      } else {
        console.error(error);
        setErrors(['No se pudieron crear las facturas. Volvé a intentarlo.']);
      }
    }
  };

  const onFile = async (file: File) => {
    setErrors([]);
    setParsedInvoices([]);
    setFileName('');
    try {
      const workbook = XLSX.read(await file.arrayBuffer());
      // Solo la primera hoja tiene facturas: las otras guardan las listas de la plantilla
      const rows = XLSX.utils.sheet_to_json<InvoiceRow>(workbook.Sheets[workbook.SheetNames[0]]);
      if (!rows.length) {
        setErrors(['La planilla está vacía. Completá al menos una fila.']);
        return;
      }
      const parsed = parseInvoiceRows(rows, cuit.registerType, cuit.vat);
      if (parsed.errors.length) {
        setErrors(parsed.errors);
        return;
      }
      setParsedInvoices(parsed.invoices);
      setFileName(file.name);
    } catch (error) {
      console.error(error);
      setErrors(['No pudimos leer el archivo. Subí la planilla en formato Excel (.xlsx).']);
    }
  };

  const isResponsableInscripto = cuit.registerType === RegisterTypes.RESPONSABLE_INSCRIPTO;
  const templateUrl = `/plantilla_facturador_web${isResponsableInscripto ? '_responsable_inscripto' : ''}.xlsx`;
  const numbersReady = registerTypeInvoices[cuit.registerType].every((invoiceType) => number[invoiceType]);
  const visibleErrors = numberError ? [numberError, ...errors] : errors;
  const total = parsedInvoices
    .flatMap(({ items }) => items)
    .reduce((sum, item) => sum + item.units! * item.unitValue!, 0);

  return (
    <main className="form-page">
      <div className="form-page-content">
        <button type="button" className="form-page-back" onClick={() => navigate('/')}>
          ← Volver a facturas
        </button>
        <header className="form-page-header">
          <div>
            <h1>Carga masiva</h1>
            <p>{cuit.fullname} · CUIT {cuit.cuit}</p>
          </div>
        </header>

        <section className="form-page-panel import-invoices-template">
          <h2>1. Completá la planilla</h2>
          <p>Cada fila es una factura. Tené en cuenta:</p>
          <ul>
            {isResponsableInscripto && (
              <li><strong>FACTURA_TIPO:</strong> A o B, en todas las filas.</li>
            )}
            <li>
              <strong>FECHA:</strong> hasta 10 días antes o después de hoy. Si la dejás vacía, se usa la de hoy.
            </li>
            <li><strong>DNI:</strong> el DNI o el CUIT del destinatario.</li>
            <li>
              <strong>CONDICION_IVA:</strong> obligatoria si el destinatario tiene CUIT
              {isResponsableInscripto && ' o la factura es A'}. Elegila de la lista.
            </li>
            <li>
              <strong>Consumidor final sin identificar:</strong> dejá el DNI vacío y elegí “Consumidor Final” en
              CONDICION_IVA. El nombre es opcional.{isResponsableInscripto && ' No sirve para facturas A.'}
            </li>
            <li>
              <strong>Ítems:</strong> hay columnas para 3 por factura, pero solo el primero es obligatorio. Si no usás los
              otros, dejalos vacíos. Si necesitás más, agregá columnas con el número que sigue: DESCRIPCION_4,
              UNIDADES_4{isResponsableInscripto ? ', UNITARIO_4 e IVA_4' : ' y UNITARIO_4'}.
            </li>
          </ul>
          <a className="form-page-secondary" href={templateUrl} download>
            Descargar planilla
          </a>
        </section>

        <section className="form-page-panel">
          <h2>2. Subí la planilla completa</h2>
          <FileField label="Archivo de Excel" fileName={fileName} accept=".xlsx,.xls" onFile={onFile} />
          {demoProfile && (
            <button
              type="button"
              className="form-page-secondary import-invoices-sample"
              onClick={() => onFile(createSampleSpreadsheet(cuit.registerType))}
            >
              Usar una planilla de ejemplo
            </button>
          )}
          <label className="form-page-checkbox import-invoices-save">
            <input type="checkbox" checked={saveToCatalog} onChange={(event) => setSaveToCatalog(event.target.checked)} />
            Guardar los clientes y productos de esta planilla
          </label>
          <p className="form-page-hint">
            Los vas a poder elegir al crear una factura. No conviene si son compradores de una sola vez.
          </p>
        </section>

        {visibleErrors.length > 0 && (
          <div className="form-page-errors" role="alert">
            <ul>
              {visibleErrors.slice(0, MAX_VISIBLE_ERRORS).map((errorItem) => (
                <li key={errorItem}>{errorItem}</li>
              ))}
              {visibleErrors.length > MAX_VISIBLE_ERRORS && (
                <li>Hay más errores para corregir ({visibleErrors.length - MAX_VISIBLE_ERRORS}).</li>
              )}
            </ul>
          </div>
        )}

        <footer className="form-page-panel form-page-footer">
          <div>
            <span>
              Total a facturar
              {parsedInvoices.length > 0 && ` · ${parsedInvoices.length} ${parsedInvoices.length === 1 ? 'factura' : 'facturas'}`}
            </span>
            <strong>{formatCurrency(total)}</strong>
            <p className="import-invoices-note">
              Se emiten en AFIP de a una. No cierres la página hasta que terminen.
            </p>
          </div>
          <Button className="form-page-submit" onClick={createInvoices} disabled={!numbersReady}>
            {numbersReady || numberError ? 'Crear facturas' : 'Cargando…'}
          </Button>
        </footer>
      </div>
    </main>
  );
};

export default ImportInvoices;

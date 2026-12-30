import '../../components/FormPage/index.css';
import './index.css';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { useEffect, useState } from 'react';
import Button from '../../components/Button';
import FileField from '../../components/FileField';
import { useAppSelector } from '../../store/store';
import { createSpreadsheetBatch } from '../../requests/batchRequests';
import { getErrorMessage } from '../../requests/userRequest';
import { RegisterTypes } from '../../class/Profile/types/RegisterTypes';
import { formatCurrency } from '../../utils/utils';
import createSampleSpreadsheet from '../../demo/sampleSpreadsheet';
import { demoProfile } from '../../demo/session';
import parseInvoiceRows, { InvoiceRow, ParsedInvoice } from './parseInvoiceRows';

const MAX_VISIBLE_ERRORS = 10;

const ImportInvoices = () => {
  const navigate = useNavigate();
  const [errors, setErrors] = useState<string[]>([]);
  const [parsedInvoices, setParsedInvoices] = useState<ParsedInvoice[]>([]);
  const [fileName, setFileName] = useState('');
  const [saveToCatalog, setSaveToCatalog] = useState(false);
  const [sending, setSending] = useState(false);

  const user = useAppSelector((state) => state.user)
  const cuit = useAppSelector((state) => state.cuit)

  useEffect(() => {
    if (!cuit.tokenExpires || new Date(cuit.tokenExpires) <= new Date()) navigate('/');
  }, [cuit, navigate]);

  // Las emite el backend. El avance se ve en el inicio
  const createInvoices = async () => {
    if (!parsedInvoices.length) {
      // Si la planilla tenía errores, se siguen mostrando esos
      if (!errors.length) setErrors(['Subí la planilla con las facturas que querés crear.']);
      return;
    }
    setErrors([]);
    setSending(true);
    try {
      await createSpreadsheetBatch({ user, cuit: cuit.id, invoices: parsedInvoices, saveToCatalog });
      navigate('/');
    } catch (error) {
      setErrors([getErrorMessage(error, 'No se pudieron crear las facturas. Volvé a intentarlo.')]);
      setSending(false);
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

        {errors.length > 0 && (
          <div className="form-page-errors" role="alert">
            <ul>
              {errors.slice(0, MAX_VISIBLE_ERRORS).map((errorItem) => (
                <li key={errorItem}>{errorItem}</li>
              ))}
              {errors.length > MAX_VISIBLE_ERRORS && (
                <li>Hay más errores para corregir ({errors.length - MAX_VISIBLE_ERRORS}).</li>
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
              Se emiten en AFIP de a una. Podés cerrar la página: las facturas se siguen emitiendo.
            </p>
          </div>
          <Button className="form-page-submit" onClick={createInvoices} disabled={sending}>
            {sending ? 'Enviando…' : 'Crear facturas'}
          </Button>
        </footer>
      </div>
    </main>
  );
};

export default ImportInvoices;

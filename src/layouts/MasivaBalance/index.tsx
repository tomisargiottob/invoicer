import '../../components/FormPage/index.css';
import './index.css';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Toastify from 'toastify-js';
import 'toastify-js/src/toastify.css';
import * as XLSX from 'xlsx';
import Button from '../../components/Button';
import FileField from '../../components/FileField';
import IBalance from '../../class/Profile/interface/IBalance';
import { importBalances } from '../../requests/balanceRequests';
import { useAppSelector } from '../../store/store';
import { formatCurrency } from '../../utils/utils';

interface BalanceRow {
  FECHA?: unknown;
  IMPORTE?: unknown;
  __rowNum__: number;
}

const MAX_VISIBLE_ERRORS = 10;

const isBlank = (value: unknown) => value === undefined || String(value).trim() === '';

// Excel guarda las fechas como días desde 1900; si la celda es de texto llega como DD/MM/AAAA
const parseDate = (value: unknown): Date | null => {
  if (typeof value === 'number') {
    const date = new Date(Math.floor(value - 25569) * 86400 * 1000);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const match = String(value).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return null;
  const [day, month, year] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 ? date : null;
};

// Un texto como "1.500" es ambiguo (¿mil quinientos o uno y medio?), así que no se acepta
const parseAmount = (value: unknown): number | null => {
  if (typeof value === 'number') return value;
  const text = String(value).trim();
  return /^-?\d+(,\d+)?$/.test(text) ? Number(text.replace(',', '.')) : null;
};

const parseRows = (rows: BalanceRow[]) => {
  const balances: IBalance[] = [];
  const errors: string[] = [];
  rows.forEach((row) => {
    const rowNumber = row.__rowNum__ + 1;
    const date = parseDate(row.FECHA);
    const amount = parseAmount(row.IMPORTE);
    if (isBlank(row.FECHA)) errors.push(`Falta la FECHA en la fila ${rowNumber}.`);
    else if (!date) errors.push(`La FECHA de la fila ${rowNumber} no es válida. Usá el formato DD/MM/AAAA.`);
    if (isBlank(row.IMPORTE)) errors.push(`Falta el IMPORTE en la fila ${rowNumber}.`);
    else if (amount === null)
      errors.push(`El IMPORTE de la fila ${rowNumber} tiene que ser un número, sin puntos de miles ni símbolos.`);
    if (date && amount !== null) balances.push({ date, amount });
  });
  return { balances, errors };
};

const ImportBalance = () => {
  const navigate = useNavigate();
  const [errors, setErrors] = useState<string[]>([]);
  const [balances, setBalances] = useState<IBalance[]>([]);
  const [fileName, setFileName] = useState('');
  const [saving, setSaving] = useState(false);
  const user = useAppSelector((state) => state.user)
  const cuit = useAppSelector((state) => state.cuit)

  useEffect(() => {
    // Al recargar la página se pierde el CUIT elegido
    if (!cuit.id) navigate('/');
  }, [cuit.id, navigate]);

  const onFile = async (file: File) => {
    setErrors([]);
    setBalances([]);
    setFileName('');
    try {
      const workbook = XLSX.read(await file.arrayBuffer());
      const rows = Object.values(workbook.Sheets).flatMap((sheet) => XLSX.utils.sheet_to_json<BalanceRow>(sheet));
      if (!rows.length) {
        setErrors(['La planilla está vacía. Completá al menos una fila.']);
        return;
      }
      const parsed = parseRows(rows);
      if (parsed.errors.length) {
        setErrors(parsed.errors);
        return;
      }
      setBalances(parsed.balances);
      setFileName(file.name);
    } catch (error) {
      console.error(error);
      setErrors(['No pudimos leer el archivo. Subí la planilla en formato Excel (.xlsx).']);
    }
  };

  const createBalances = async () => {
    if (!balances.length) {
      // Si la planilla tenía errores, se siguen mostrando esos
      if (!errors.length) setErrors(['Subí la planilla con los importes que querés agregar.']);
      return;
    }
    try {
      setErrors([]);
      setSaving(true);
      await importBalances(balances, cuit.id, user);
      // El inicio vuelve a pedir el balance al montarse
      navigate('/');
      Toastify({
        text: 'El balance se importó correctamente',
        style: {
          background: 'green',
          color: 'white',
        },
        position: 'center',
        duration: 3000,
      }).showToast();
    } catch (error: any) {
      console.error(error);
      setSaving(false);
      setErrors([error.response?.data?.message || 'No se pudo importar el balance. Volvé a intentarlo.']);
    }
  };

  const total = balances.reduce((sum, { amount }) => sum + amount, 0);

  return (
    <main className="form-page">
      <div className="form-page-content">
        <button type="button" className="form-page-back" onClick={() => navigate('/')}>
          ← Volver al inicio
        </button>
        <header className="form-page-header">
          <div>
            <h1>Importar balance</h1>
            <p>{cuit.fullname} · CUIT {cuit.cuit}</p>
          </div>
        </header>

        <section className="form-page-panel import-balance-template">
          <h2>1. Completá la planilla</h2>
          <p>
            Agregá una fila con fecha e importe por cada monto que facturaste por otro medio. El balance
            cuenta solo los últimos 12 meses.
          </p>
          <a className="form-page-secondary" href="/plantilla_balance.xlsx" download>
            Descargar planilla
          </a>
        </section>

        <section className="form-page-panel">
          <h2>2. Subí la planilla completa</h2>
          <FileField label="Archivo de Excel" fileName={fileName} accept=".xlsx,.xls" onFile={onFile} />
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
              Total a importar
              {balances.length > 0 && ` · ${balances.length} ${balances.length === 1 ? 'importe' : 'importes'}`}
            </span>
            <strong>{formatCurrency(total)}</strong>
            <p className="import-balance-note">Se suma a lo que ya tenés cargado.</p>
          </div>
          <Button className="form-page-submit" onClick={createBalances} disabled={saving}>
            {saving ? 'Importando…' : 'Importar balance'}
          </Button>
        </footer>
      </div>
    </main>
  );
};

export default ImportBalance;

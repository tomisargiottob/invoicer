import { FormEvent, useEffect, useRef, useState } from 'react';
import FileField from '../../components/FileField';
import Input from '../../components/Input';
import toast from '../../components/Toast';
import { CuitOverview, PurchaseVat, updatePurchaseVat } from '../../requests/cuitRequests';
import { useAppSelector } from '../../store/store';
import { formatCurrency } from '../../utils/utils';
import { ParsedPurchases, parsePurchases, parseTypedAmount, PurchasesError } from './parsePurchases';
import { getPeriodMonth } from './status';

interface PurchasesDialogProps {
  cuit: CuitOverview;
  period: string;
  onSaved: (purchases: PurchaseVat) => void;
  onClose: () => void;
}

const formatAmount = (amount: number) => amount.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const countReceipts = (count: number) => `${count} ${count === 1 ? 'comprobante' : 'comprobantes'}`;

// Se monta al abrirlo, para que cada CUIT empiece vacío
const PurchasesDialog = ({ cuit, period, onSaved, onClose }: PurchasesDialogProps) => {
  const user = useAppSelector((state) => state.user);
  const dialog = useRef<HTMLDialogElement>(null);
  const current = cuit.vatReturn?.purchases;
  const [amount, setAmount] = useState(current ? formatAmount(current.amount) : '');
  const [fileName, setFileName] = useState('');
  const [parsed, setParsed] = useState<ParsedPurchases>();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const month = getPeriodMonth(period);

  useEffect(() => { dialog.current?.showModal(); }, []);

  const onFile = async (file: File) => {
    setError('');
    setParsed(undefined);
    setFileName('');
    try {
      const result = parsePurchases(await file.arrayBuffer(), file.name, { cuit: cuit.cuit, period });
      setParsed(result);
      setFileName(file.name);
      setAmount(formatAmount(result.amount));
    } catch (err) {
      if (!(err instanceof PurchasesError)) console.error(err);
      setError(err instanceof PurchasesError ? err.message : 'No pudimos leer el archivo. Volvé a descargarlo de ARCA.');
    }
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const typedAmount = parseTypedAmount(amount);
    if (typedAmount === null) {
      setError('Subí el archivo o escribí el importe de IVA, por ejemplo 150.000,50. Si no hubo compras, escribí 0.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const source = parsed && typedAmount === parsed.amount ? 'ARCA' : 'MANUAL';
      const purchases = await updatePurchaseVat({ user, id: cuit.id, period, amount: typedAmount, source });
      onSaved(purchases);
      toast.success(`Se guardó el IVA compras de ${cuit.fullname}`);
      dialog.current?.close();
    } catch (err) {
      setError((err as Error).message || 'No se pudieron guardar las compras. Volvé a intentarlo.');
      setSaving(false);
    }
  };

  return (
    <dialog ref={dialog} className="form-page-dialog" aria-labelledby="overview-purchases-title" onClose={onClose}>
      <form className="overview-purchases" onSubmit={save} noValidate>
        <h2 id="overview-purchases-title">IVA compras de {month}</h2>
        <p>{cuit.fullname} · CUIT {cuit.cuit}</p>
        <FileField label="Archivo de Mis Comprobantes Recibidos" fileName={fileName} accept=".xlsx,.xls,.csv" onFile={onFile} />
        <p className="overview-detail">
          Descargalo de ARCA, desde Mis Comprobantes &gt; Recibidos, en Excel o CSV. El archivo se lee en tu navegador: guardamos solo el total.
        </p>
        {parsed && (
          <p className="overview-purchases-summary" role="status">
            {countReceipts(parsed.count)} de {month} con IVA para descontar: {formatCurrency(parsed.amount)}.
            {parsed.withoutCredit > 0 && ` No sumamos ${countReceipts(parsed.withoutCredit)} que no ${parsed.withoutCredit === 1 ? 'es' : 'son'} A ni M.`}
            {parsed.otherMonths > 0 && ` Hay ${countReceipts(parsed.otherMonths)} de otros meses que no se ${parsed.otherMonths === 1 ? 'cuenta' : 'cuentan'}.`}
          </p>
        )}
        <Input
          label="O escribí el importe de IVA"
          placeholder="150.000,50"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
        />
        {error && <div className="form-page-errors" role="alert">{error}</div>}
        <div className="form-page-actions">
          <button type="button" className="form-page-secondary" onClick={() => dialog.current?.close()}>Cancelar</button>
          <button type="submit" className="button form-page-submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </dialog>
  );
};

export default PurchasesDialog;

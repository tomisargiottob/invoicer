import '../FormPage/index.css';
import { FormEvent, ReactNode, useState } from 'react';
import { AllowedVats } from '../../class/Invoice/types/InvoiceTypes';
import { MonotributoCategory, monotributoCategories } from '../../class/Profile/types/MonotributoCategories';
import { RegisterTypes } from '../../class/Profile/types/RegisterTypes';
import { CuitAccountInput } from '../../store/CuitSlice';
import { parsePhone, PHONE_ERROR } from '../../utils/phone';
import DateField from '../DateField';
import Input from '../Input';

interface CuitFormProps {
  /** Los datos del CUIT que se edita. Sin ellos, se agrega uno nuevo */
  initialData?: CuitAccountInput;
  submitLabel: string;
  submittingLabel: string;
  /** Si falla, el mensaje del error se muestra en el formulario */
  onSubmit: (profile: CuitAccountInput) => Promise<void>;
  /** Va junto al botón principal */
  secondaryAction?: ReactNode;
}

// Las reglas se repiten en el backend (controllers/invoicer/cuit.js)
const validate = (profile: CuitAccountInput) => {
  const errors: string[] = [];
  if (!profile.fullname) errors.push('Ingresá el nombre completo.');
  if (!/[0-9]{2}-[0-9]+-[0-9]/.test(profile.cuit)) errors.push('Ingresá un CUIT o CUIL válido (XX-XXXXXXXX-X).');
  if (!profile.registerType) errors.push('Elegí el tipo de registro.');
  if (profile.phone && !parsePhone(profile.phone)) errors.push(PHONE_ERROR);
  if (!profile.address) errors.push('Ingresá la dirección comercial.');
  if (!/^[0-9]{5}$/.test(profile.salePoint)) errors.push('El punto de venta debe tener 5 dígitos.');
  if (!profile.initAct) errors.push('Ingresá la fecha de inicio de actividades.');
  if (profile.staticVat && !AllowedVats.includes(profile.vat)) {
    errors.push('Elegí un porcentaje de IVA permitido por AFIP.');
  }
  return errors;
};

const CuitForm = ({ initialData, submitLabel, submittingLabel, onSubmit, secondaryAction }: CuitFormProps) => {
  const isEditing = Boolean(initialData);
  const [fullname, setFullname] = useState(initialData?.fullname ?? '');
  const [cuit, setCuit] = useState(initialData?.cuit ?? '');
  const [registerType, setRegisterType] = useState<RegisterTypes | ''>(initialData?.registerType ?? '');
  const [monotributoCategory, setMonotributoCategory] = useState<MonotributoCategory | ''>(initialData?.monotributoCategory ?? '');
  const [salePoint, setSalePoint] = useState(initialData?.salePoint ?? '');
  const [initAct, setInitAct] = useState(initialData?.initAct.substring(0, 10) ?? '');
  const [address, setAddress] = useState(initialData?.address ?? '');
  const [phone, setPhone] = useState(initialData?.phone ?? '');
  const [vat, setVat] = useState(initialData?.vat ?? 21);
  const [errors, setErrors] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const cuitChange = (value: string) => {
    if (value.length > 2 && value[2] !== '-') {
      setCuit([value.slice(0, 2), '-', value.slice(2)].join(''));
    } else if (value.length > 11 && value[11] !== '-') {
      setCuit([value.slice(0, 11), '-', value.slice(11)].join(''));
    } else {
      setCuit(value);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const profile: CuitAccountInput = {
      fullname: fullname.trim(),
      cuit,
      registerType: registerType as RegisterTypes,
      // Con null se borra la que tenía
      ...(registerType === RegisterTypes.MONOTRIBUTO && { monotributoCategory: monotributoCategory || null }),
      salePoint: salePoint.trim(),
      address: address.trim(),
      // Con null se borra el que tenía
      phone: phone.trim() || null,
      initAct: initAct && new Date(initAct).toISOString(),
      staticVat: true,
      vat,
    };
    const validationErrors = validate(profile);
    setErrors(validationErrors);
    if (validationErrors.length) return;
    setSubmitting(true);
    try {
      await onSubmit(profile);
    } catch (err) {
      setErrors([(err as Error).message || 'Error desconocido, volvé a intentarlo.']);
      setSubmitting(false);
    }
  };

  return (
    <form className="form-page-form" onSubmit={submit} noValidate>
      <section className="form-page-panel">
        <h2>Datos del contribuyente</h2>
        <div className="form-page-fields">
          <Input
            label="Nombre completo"
            containerStyle={{ gridColumn: '1 / -1' }}
            value={fullname}
            onChange={(event) => setFullname(event.target.value)}
          />
          <Input
            label="CUIT / CUIL"
            placeholder="XX-XXXXXXXX-X"
            value={cuit}
            disabled={isEditing}
            onChange={(event) => cuitChange(event.target.value)}
          />
          <label className="input-container">
            <span className="input-label">Tipo de registro</span>
            <select
              className="input"
              value={registerType}
              onChange={(event) => setRegisterType(event.target.value as RegisterTypes)}
            >
              <option value="" disabled>Elegí un tipo</option>
              <option value={RegisterTypes.MONOTRIBUTO}>Monotributista</option>
              <option value={RegisterTypes.RESPONSABLE_INSCRIPTO}>Responsable inscripto</option>
            </select>
          </label>
          {registerType === RegisterTypes.MONOTRIBUTO && (
            <label className="input-container">
              <span className="input-label">Categoría de Monotributo (opcional)</span>
              <select
                className="input"
                value={monotributoCategory}
                onChange={(event) => setMonotributoCategory(event.target.value as MonotributoCategory | '')}
              >
                <option value="">Sin indicar</option>
                {monotributoCategories.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </label>
          )}
          <Input
            label="Dirección comercial"
            containerStyle={{ gridColumn: '1 / -1' }}
            value={address}
            onChange={(event) => setAddress(event.target.value)}
          />
          <Input
            label="WhatsApp (opcional)"
            placeholder="351 1234567"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
        </div>
      </section>

      <section className="form-page-panel">
        <h2>Facturación</h2>
        <div className="form-page-fields">
          <Input
            label="Punto de venta"
            placeholder="00001"
            value={salePoint}
            onChange={(event) => setSalePoint(event.target.value)}
          />
          <DateField
            label="Inicio de actividades"
            value={initAct}
            onChange={setInitAct}
          />
          {registerType === RegisterTypes.RESPONSABLE_INSCRIPTO && (
            <label className="input-container">
              <span className="input-label">Porcentaje de IVA</span>
              <select
                className="input"
                value={vat}
                onChange={(event) => setVat(Number(event.target.value))}
              >
                {[...AllowedVats].sort((a, b) => b - a).map((rate) => (
                  <option key={rate} value={rate}>{rate.toLocaleString('es-AR')}%</option>
                ))}
              </select>
            </label>
          )}
        </div>
      </section>

      {errors.length > 0 && (
        <div className="form-page-errors" role="alert">
          <ul>
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="form-page-actions">
        {secondaryAction}
        <button type="submit" className="button form-page-submit" disabled={submitting}>
          {submitting ? submittingLabel : submitLabel}
        </button>
      </div>
    </form>
  );
};

export default CuitForm;

import CatalogPage from '../../components/CatalogPage';
import Input from '../../components/Input';
import { CUIT_DOCUMENT_TYPE, DNI_DOCUMENT_TYPE } from '../../class/Invoice/types/DocumentTypes';
import InvoiceTypes from '../../class/Invoice/types/InvoiceTypes';
import { getDefaultVatCondition, getVatConditions, vatConditionLabel } from '../../class/Invoice/types/VatConditions';
import { Customer } from '../../requests/catalogRequests';

type CustomerValues = Omit<Customer, 'id' | 'vatCondition'> & { vatCondition?: number };

const documentLabels: { [type: string]: string } = { [DNI_DOCUMENT_TYPE]: 'DNI', [CUIT_DOCUMENT_TYPE]: 'CUIT' };

const cleanDocument = (document: string) => document.replace(/[.\-\s]/g, '');

const getValues = (customer?: Customer): CustomerValues => ({
  name: customer?.name || '',
  documentType: customer?.documentType || '',
  document: customer?.document || '',
  vatCondition: customer?.vatCondition,
  email: customer?.email || '',
});

// Las reglas se repiten en el backend (services/catalogService.js). Si cambia una, cambiar la otra
const validate = ({ name, documentType, document, vatCondition, email }: CustomerValues) => {
  const errors = [];
  if (!name.trim()) errors.push('Ingresá el nombre o la razón social.');
  if (!documentType) errors.push('Elegí el tipo de documento.');
  if (documentType === DNI_DOCUMENT_TYPE && !/^\d{7,8}$/.test(cleanDocument(document))) errors.push('Ingresá un DNI de 7 u 8 números.');
  if (documentType === CUIT_DOCUMENT_TYPE && !/^\d{11}$/.test(cleanDocument(document))) errors.push('Ingresá un CUIT de 11 números.');
  if (!vatCondition) errors.push('Elegí la condición frente al IVA.');
  if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.push('El correo electrónico no es válido.');
  return errors;
};

const Customers = () => (
  <CatalogPage
    type="customers"
    title="Clientes"
    itemName="cliente"
    hint="Agregalos acá o guardalos al crear una factura. Después los elegís de una lista, sin volver a escribir sus datos."
    searchPlaceholder="Buscá por nombre, documento o correo"
    getKeywords={({ name, document, email }) => [name, document, email]}
    renderDetail={({ documentType, document, vatCondition, email }) =>
      [`${documentLabels[documentType]} ${document}`, vatConditionLabel(vatCondition), email].filter(Boolean).join(' · ')}
    getValues={getValues}
    validate={validate}
    getData={(values) => ({
      ...values,
      name: values.name.trim(),
      document: cleanDocument(values.document),
      vatCondition: values.vatCondition!,
      email: values.email.trim(),
    })}
    renderFields={(values, onChange) => (
      <>
        <Input
          label="Nombre o razón social"
          containerStyle={{ gridColumn: '1 / -1' }}
          value={values.name}
          onChange={(event) => onChange({ name: event.target.value })}
        />
        <label className="input-container">
          <span className="input-label">Tipo de documento</span>
          <select
            className="input"
            value={values.documentType}
            onChange={({ target }) => onChange({
              documentType: target.value,
              // Al pasar de DNI a CUIT no puede quedar "Consumidor Final" sin que lo elijan
              vatCondition: getDefaultVatCondition(target.value, InvoiceTypes.C),
            })}
          >
            <option value="" disabled>Elegí un tipo</option>
            {Object.entries(documentLabels).map(([type, label]) => <option key={type} value={type}>{label}</option>)}
          </select>
        </label>
        <Input
          label="Número de documento"
          value={values.document}
          onChange={(event) => onChange({ document: event.target.value })}
        />
        <label className="input-container" style={{ gridColumn: '1 / -1' }}>
          <span className="input-label">Condición frente al IVA</span>
          <select
            className="input"
            value={values.vatCondition || ''}
            onChange={(event) => onChange({ vatCondition: Number(event.target.value) })}
          >
            <option value="" disabled>Elegí una condición</option>
            {/* La factura C admite todas */}
            {getVatConditions(InvoiceTypes.C).map(({ code, label }) => <option key={code} value={code}>{label}</option>)}
          </select>
        </label>
        <Input
          label="Correo (opcional)"
          type="email"
          placeholder="cliente@ejemplo.com"
          containerStyle={{ gridColumn: '1 / -1' }}
          value={values.email}
          onChange={(event) => onChange({ email: event.target.value })}
        />
      </>
    )}
  />
);

export default Customers;

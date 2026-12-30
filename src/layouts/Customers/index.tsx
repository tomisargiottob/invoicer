import CatalogPage from '../../components/CatalogPage';
import Input from '../../components/Input';
import { CUIT_DOCUMENT_TYPE, DNI_DOCUMENT_TYPE, FINAL_CONSUMER_DOCUMENT_TYPE } from '../../class/Invoice/types/DocumentTypes';
import InvoiceTypes from '../../class/Invoice/types/InvoiceTypes';
import { FINAL_CONSUMER, getDefaultVatCondition, getVatConditions, vatConditionLabel } from '../../class/Invoice/types/VatConditions';
import { Customer } from '../../requests/catalogRequests';

type CustomerValues = Omit<Customer, 'id' | 'vatCondition'> & { vatCondition?: number };

const documentLabels: { [type: string]: string } = { [DNI_DOCUMENT_TYPE]: 'DNI', [CUIT_DOCUMENT_TYPE]: 'CUIT' };

const cleanDocument = (document: string) => document.replace(/[.\-\s]/g, '');

// Solo un consumidor final puede no tener documento
const isDocumentOptional = ({ vatCondition }: CustomerValues) => vatCondition === FINAL_CONSUMER;
const hasNoDocument = (values: CustomerValues) => isDocumentOptional(values) && !values.document.trim();

const getValues = (customer?: Customer): CustomerValues => ({
  name: customer?.name || '',
  documentType: customer?.document ? customer.documentType : '',
  document: customer?.document || '',
  vatCondition: customer ? customer.vatCondition : FINAL_CONSUMER,
  email: customer?.email || '',
});

// Las reglas se repiten en el backend (services/catalogService.js). Si cambia una, cambiar la otra
const validate = (values: CustomerValues) => {
  const { name, documentType, document, vatCondition, email } = values;
  const errors = [];
  if (!name.trim()) errors.push('Ingresá el nombre o la razón social.');
  if (!hasNoDocument(values)) {
    if (!documentType) errors.push('Elegí el tipo de documento.');
    if (documentType === DNI_DOCUMENT_TYPE && !/^\d{7,8}$/.test(cleanDocument(document))) errors.push('Ingresá un DNI de 7 u 8 números.');
    if (documentType === CUIT_DOCUMENT_TYPE && !/^\d{11}$/.test(cleanDocument(document))) errors.push('Ingresá un CUIT de 11 números.');
  }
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
      [document ? `${documentLabels[documentType]} ${document}` : 'Sin documento', vatConditionLabel(vatCondition), email].filter(Boolean).join(' · ')}
    getValues={getValues}
    validate={validate}
    getData={(values) => ({
      ...values,
      name: values.name.trim(),
      documentType: hasNoDocument(values) ? FINAL_CONSUMER_DOCUMENT_TYPE : values.documentType,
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
          <span className="input-label">Tipo de documento{isDocumentOptional(values) && ' (opcional)'}</span>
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
          label={isDocumentOptional(values) ? 'Número (opcional)' : 'Número de documento'}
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

import CatalogPage from '../../components/CatalogPage';
import Input from '../../components/Input';
import { ivaLabel, ivaRates, untaxedIvas } from '../../class/Invoice/types/IvaRates';
import { useAppSelector } from '../../store/store';
import { formatCurrency } from '../../utils/utils';

interface ProductValues {
  name: string;
  unitValue: string;
  iva: string;
}

// Las reglas se repiten en el backend (services/catalogService.js). Si cambia una, cambiar la otra
const validate = ({ name, unitValue }: ProductValues) => {
  const errors = [];
  if (!name.trim()) errors.push('Ingresá el nombre del producto.');
  if (!(Number(unitValue) > 0)) errors.push('Ingresá un precio mayor a 0.');
  return errors;
};

const Products = () => {
  const vat = useAppSelector((state) => state.cuit.vat);

  return (
    <CatalogPage
      type="products"
      title="Productos"
      itemName="producto"
      hint="Agregalos acá o guardalos al crear una factura. Después los elegís de una lista, con su precio y su IVA."
      searchPlaceholder="Buscá por nombre"
      getKeywords={({ name }) => [name]}
      renderDetail={({ unitValue, iva }) => `${formatCurrency(unitValue)} · IVA ${ivaLabel(iva)}`}
      getValues={(product): ProductValues => ({
        name: product?.name || '',
        unitValue: product ? String(product.unitValue) : '',
        iva: product?.iva ?? String(vat),
      })}
      validate={validate}
      getData={({ name, unitValue, iva }) => ({ name: name.trim(), unitValue: Number(unitValue), iva })}
      renderFields={(values, onChange) => (
        <>
          <Input
            label="Nombre"
            containerStyle={{ gridColumn: '1 / -1' }}
            value={values.name}
            onChange={(event) => onChange({ name: event.target.value })}
          />
          <Input
            label="Precio con IVA incluido"
            type="number"
            placeholder="0"
            value={values.unitValue}
            onChange={(event) => onChange({ unitValue: event.target.value })}
          />
          <label className="input-container">
            <span className="input-label">IVA</span>
            <select className="input" value={values.iva} onChange={(event) => onChange({ iva: event.target.value })}>
              {[...ivaRates, ...untaxedIvas].map((iva) => <option key={iva} value={iva}>{ivaLabel(iva)}</option>)}
            </select>
          </label>
        </>
      )}
    />
  );
};

export default Products;

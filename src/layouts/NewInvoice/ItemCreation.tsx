import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { InvoiceItem } from "../../class/Invoice/interface/IInvoice"
import Autocomplete from "../../components/Autocomplete"
import Input from "../../components/Input"
import { ivaLabel, ivaRates } from "../../class/Invoice/types/IvaRates"
import { Product } from "../../requests/catalogRequests"
import { faTrash } from "@fortawesome/free-solid-svg-icons"
import { Dispatch, SetStateAction, useEffect } from "react"
import { useAppSelector } from "../../store/store"
import { formatCurrency } from "../../utils/utils"
import "./ItemCreation.css"

interface ItemCreationProps {
  items: InvoiceItem[]
  setItems: Dispatch<SetStateAction<any>>
  // Para elegir de una lista. Sin ella, la descripción solo se escribe
  products?: Product[]
  // El ítem recuerda el producto elegido, para usar su precio en cada fecha. Ver layouts/RecurringInvoices
  tracksProducts?: boolean
}

const ItemCreation = ({items, setItems, products, tracksProducts}: ItemCreationProps) => {
    const cuit = useAppSelector((state) => state.cuit)
    useEffect(() => {
        if(items.length === 0) {
          setItems([{
            id: 0,
            description: '',
            iva: cuit.vat ?? 0,
            unitValue: 0,
            units: 0,
          }])
        }
      },[items])
    
      const handleAddItem = () => {
        setItems([...items, {
          id: items.length,
          description: '',
          iva: cuit.vat ?? 0,
          unitValue: 0,
          units: 0,
        }])
      }
    
      const handleRemoveItem = (id: number) => {
        const itemsCopy = [...items]
        itemsCopy.splice(id, 1)
        setItems(itemsCopy)
      }
    
      const handleItemChange = (id: number, property: keyof InvoiceItem , value: any) => {
        const itemsCopy = [...items]
        const itemCopy = itemsCopy[id]
        itemCopy[property] = value
        // Con otro nombre, precio o IVA ya no es ese producto
        if(property !== 'units') delete itemCopy.product
        setItems(itemsCopy)
      }
    
      const handleSelectProduct = (id: number, productId: string) => {
        const {name, unitValue, iva} = products!.find((product) => product.id === productId)!
        setItems(items.map((item, idx) => idx === id
          ? { ...item, description: name, unitValue, iva, units: item.units || 1, ...(tracksProducts && { product: productId }) }
          : item))
      }

    const formatAmount = (value: number) => `$ ${(value || 0).toLocaleString('es-AR', { maximumFractionDigits: 2 })}`

    return (
        <div className="invoice-items">
        {items.map((item, idx) => {
          const total = (item.units || 0) * (item.unitValue || 0)
          const iva = String(item.iva ?? 0)
          // El precio unitario incluye IVA, igual que en el cálculo que el servidor envía a AFIP
          const ivaAmount = total * Number(iva) / (100 + Number(iva))
          return (<div className="invoice-items-row" key={idx}>
            {products ? (
              <Autocomplete
                label="Descripción"
                containerStyle={{ gridColumn: '1 / -1' }}
                placeholder={products.length ? 'Elegí un producto o escribí uno nuevo' : undefined}
                options={products.map(({ id, name, unitValue }) => ({ id, label: name, detail: formatCurrency(unitValue) }))}
                value={item.description || ''}
                onChange={(value) => handleItemChange(idx, 'description', value)}
                onSelect={(productId) => handleSelectProduct(idx, productId)}
              />
            ) : (
              <Input
                label="Descripción"
                containerStyle={{ gridColumn: '1 / -1' }}
                onChange={(e) => {
                  handleItemChange(idx, 'description', e.target.value)
                }}
                value={item.description}
              />
            )}
            <Input
              label="Unidades"
              type="number"
              onChange={(e) => {
                handleItemChange(idx, 'units', e.target.value)
              }}
              placeholder="0"
              value={item.units ? String(item.units) : ''}
            />
            <Input
              label="Valor unitario"
              type="number"
              onChange={(e) => {
                handleItemChange(idx, 'unitValue', e.target.value)
              }}
              placeholder="0"
              value={item.unitValue ? String(item.unitValue) : ''}
            />
            <label className="input-container">
              <span className="input-label">IVA</span>
              <select
                className="input"
                value={iva}
                onChange={(e) => handleItemChange(idx, 'iva', e.target.value)}
              >
                {ivaRates.map((rate) => (
                  <option key={rate} value={rate}>{ivaLabel(rate)}</option>
                ))}
                {/* La importación desde Excel puede traer "Exento" o "No gravado" */}
                {!ivaRates.includes(iva) && <option value={iva}>{iva}</option>}
              </select>
            </label>
            <div className="invoice-items-amount">
              <span>Monto IVA</span>
              <strong>{formatAmount(ivaAmount)}</strong>
            </div>
            <div className="invoice-items-amount">
              <span>Total</span>
              <strong>{formatAmount(total)}</strong>
            </div>
            <button type="button" className="invoice-items-remove" aria-label={`Eliminar ítem ${idx + 1}`} onClick={()=>handleRemoveItem(idx)}>
              <FontAwesomeIcon icon={faTrash}/>
            </button>
            {tracksProducts && Boolean(item.unitValue) && (
              <p className="invoice-items-price">
                {item.product
                  ? 'Sigue el precio de Productos: si lo cambiás ahí, las próximas facturas salen con el nuevo.'
                  : 'Precio fijo. Para que siga el de Productos, elegí el producto de la lista.'}
              </p>
            )}
          </div>)
        })}
          <button type="button" className="invoice-items-add" onClick={handleAddItem}>
            + Agregar ítem
          </button>
        </div>
    )
}

export default ItemCreation

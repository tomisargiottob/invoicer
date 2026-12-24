import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { InvoiceItem } from "../../class/Invoice/interface/IInvoice"
import Input from "../../components/Input"
import { faTrash } from "@fortawesome/free-solid-svg-icons"
import { Dispatch, SetStateAction, useEffect } from "react"
import { useAppSelector } from "../../store/store"
import "./ItemCreation.css"

const ItemCreation = ({items, setItems}: {items: InvoiceItem[], setItems: Dispatch<SetStateAction<any>>}) => {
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
          iva: 0,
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
        setItems(itemsCopy)
      }
    
    const formatAmount = (value: number) => `$ ${(value || 0).toLocaleString('es-AR')}`

    return (
        <div className="invoice-items">
        {items.map((item, idx) => {
          const total = (item.units || 0) * (item.unitValue || 0)
          return (<div className="invoice-items-row" key={idx}>
            <Input
              label="Descripción"
              containerStyle={{ gridColumn: '1 / -1' }}
              onChange={(e) => {
                handleItemChange(idx, 'description', e.target.value)
              }}
              value={item.description}
            />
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
                value={String(item.iva ?? 0)}
                onChange={(e) => handleItemChange(idx, 'iva', e.target.value)}
              >
                <option value="27">27%</option>
                <option value="21">21%</option>
                <option value="10.5">10,5%</option>
                <option value="5">5%</option>
                <option value="2.5">2,5%</option>
                <option value="0">0%</option>
              </select>
            </label>
            <div className="invoice-items-amount">
              <span>Monto IVA</span>
              <strong>{formatAmount(total * (1 - +item.iva!/100) * +item.iva!/100)}</strong>
            </div>
            <div className="invoice-items-amount">
              <span>Total</span>
              <strong>{formatAmount(total)}</strong>
            </div>
            <button type="button" className="invoice-items-remove" aria-label={`Eliminar ítem ${idx + 1}`} onClick={()=>handleRemoveItem(idx)}>
              <FontAwesomeIcon icon={faTrash}/>
            </button>
          </div>)
        })}
          <button type="button" className="invoice-items-add" onClick={handleAddItem}>
            + Agregar ítem
          </button>
        </div>
    )
}

export default ItemCreation

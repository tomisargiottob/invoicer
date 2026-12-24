import React, { useState, Dispatch } from "react"
import { useAppSelector } from "../../store/store"
import './index.css'
import Input from '../Input';
import { CuitAccount } from "../../store/CuitSlice";


const CuitSelection = ({selectProfile}: { selectProfile: Dispatch<React.SetStateAction<CuitAccount | undefined>>}) => {
    const user = useAppSelector((state) => state.user)
    const [accounts, setAccounts] = useState(user.cuitAccounts)

    const handleFilterChange = (value: string ) => {
        if(value) {
            setAccounts(user.cuitAccounts.filter((cuitAccount) => {
                const cuit = cuitAccount.cuit.replace('-', '')
                const parsedCuit = value.replace('-', '')

                return cuitAccount.fullname.toLowerCase().includes(value.toLowerCase()) || cuit.includes(parsedCuit)
            }))
        } else {
            setAccounts(user.cuitAccounts)
        }
    }

    return (
        <div className="cuit-selection-container">
            <div className="cuit-selection-section">
            <h2>Elegí la cuenta a la que querés conectarte</h2>
                <Input placeholder="Buscá por nombre o CUIT" onChange={(e) => handleFilterChange(e.target.value)} containerStyle={{marginBottom: 12}}></Input>
                <div className="cuit-selection-options">
                    {accounts.length ? <>
                        {accounts.map((account, idx) => (
                            <button type="button" key={idx} className="cuit-selection-account" onClick={()=>selectProfile(account)}>
                                <span>
                                    {account.fullname}
                                </span>
                                <span>
                                    ({account.cuit})
                                </span>
                            </button>
                        ))}</>
                    : <div className="filter-message">Ningún CUIT coincide con tu búsqueda</div>
                }
                </div>
            </div>
        </div>
    )
}

export default CuitSelection
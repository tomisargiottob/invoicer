import React, { useState, Dispatch } from "react"
import { useAppSelector } from "../../store/store"
import './index.css'
import Input from '../Input';
import { CuitAccount } from "../../store/CuitSlice";
import { filterCuitAccounts } from './filterCuitAccounts';


const CuitSelection = ({selectProfile}: { selectProfile: Dispatch<React.SetStateAction<CuitAccount | undefined>>}) => {
    const user = useAppSelector((state) => state.user)
    const [search, setSearch] = useState('')
    const accounts = filterCuitAccounts(user.cuitAccounts, search)

    return (
        <div className="cuit-selection-container">
            <div className="cuit-selection-section">
            <h2>Elegí la cuenta a la que querés conectarte</h2>
                <Input placeholder="Buscá por nombre o CUIT" onChange={(e) => setSearch(e.target.value)} containerStyle={{marginBottom: 12}}></Input>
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
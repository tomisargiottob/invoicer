import './index.css';
import { useState } from 'react';
import { faCheck, faChartSimple, faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useNavigate } from 'react-router-dom';
import { filterCuitAccounts } from '../../CuitSelection/filterCuitAccounts';
import { getRegisterLabel } from '../../../class/Profile/types/RegisterTypes';
import { accountLabel, demoProfile, goToAccount } from '../../../demo/session';
import { CuitAccount } from '../../../store/CuitSlice';
import { useAppSelector } from '../../../store/store';

// Con pocos CUIT la lista se ve entera y el buscador sobra
const MIN_CUITS_TO_SEARCH = 6;

const CuitMenu = ({
  id,
  selectedId,
  onSelect,
}: {
  id: string;
  selectedId?: string;
  onSelect: (profile: CuitAccount) => void;
}) => {
  const navigate = useNavigate();
  const accounts = useAppSelector((state) => state.user.cuitAccounts);
  const [search, setSearch] = useState('');
  const visibleAccounts = filterCuitAccounts(accounts, search);

  return (
    <div id={id} className="navbar-menu cuit-menu">
      {accounts.length >= MIN_CUITS_TO_SEARCH && (
        <input
          type="search"
          className="cuit-menu-search"
          aria-label="Buscar CUIT"
          placeholder="Buscá por nombre o CUIT"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      )}
      {visibleAccounts.length > 0 ? (
        <ul className="cuit-menu-list">
          {visibleAccounts.map((account) => {
            const isSelected = account.id === selectedId;
            return (
              <li key={account.id}>
                <button
                  type="button"
                  className="navbar-menu-item cuit-menu-account"
                  aria-current={isSelected ? 'true' : undefined}
                  onClick={() => onSelect(account)}
                >
                  <span className="cuit-menu-check">
                    {isSelected && <FontAwesomeIcon icon={faCheck} />}
                  </span>
                  <span className="cuit-menu-account-info">
                    <span>{account.fullname}</span>
                    <span className="cuit-menu-account-cuit">{account.cuit}</span>
                    <span className="cuit-menu-account-cuit">{getRegisterLabel(account)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="cuit-menu-message" role="status">
          {accounts.length
            ? 'Ningún CUIT coincide con tu búsqueda'
            : 'Todavía no tenés ningún CUIT registrado'}
        </p>
      )}
      <div className="cuit-menu-footer">
        {accounts.length > 0 && (
          <button type="button" className="navbar-menu-item cuit-menu-add" onClick={() => navigate('/overview')}>
            <span className="cuit-menu-check"><FontAwesomeIcon icon={faChartSimple} /></span>
            Ver visión global
          </button>
        )}
        <button type="button" className="navbar-menu-item cuit-menu-add" onClick={demoProfile ? goToAccount : () => navigate('/newProfile')}>
          <span className="cuit-menu-check"><FontAwesomeIcon icon={faPlus} /></span>
          {demoProfile ? `${accountLabel} para agregar tu CUIT` : 'Agregar CUIT'}
        </button>
      </div>
    </div>
  );
};

export default CuitMenu;

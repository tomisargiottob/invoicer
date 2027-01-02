import { faChevronDown, faCircleQuestion, faUser } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useRef, useState } from 'react';
import './index.css';
import CuitMenu from './CuitMenu';
import NavBarProfile from './NavBarProfile';
import { CuitAccount, unsetCuitAccount } from '../../store/CuitSlice';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import useDismissibleMenu from '../../utils/useDismissibleMenu';
import { supportUrl } from '../../utils/whatsapp';

type Menu = 'cuit' | 'user';

const Navbar = ({
  selectedProfile,
  onSelectedProfile,
  paymentRequired,
}: {
  selectedProfile?: CuitAccount;
  onSelectedProfile: (profile: CuitAccount) => void;
  paymentRequired: boolean
}) => {
  const [openMenu, setOpenMenu] = useState<Menu | null>(null);
  const cuitContainer = useRef<HTMLDivElement>(null);
  const userContainer = useRef<HTMLDivElement>(null);
  const cuitTrigger = useRef<HTMLButtonElement>(null);
  const userTrigger = useRef<HTMLButtonElement>(null);
  const dispatch = useDispatch()
  const navigate = useNavigate()

  const closeMenu = () => setOpenMenu(null);

  const toggleMenu = (menu: Menu) => setOpenMenu((current) => (current === menu ? null : menu));

  const onCuitBlur = useDismissibleMenu({ isOpen: openMenu === 'cuit', container: cuitContainer, trigger: cuitTrigger, onClose: closeMenu });
  const onUserBlur = useDismissibleMenu({ isOpen: openMenu === 'user', container: userContainer, trigger: userTrigger, onClose: closeMenu });

  const goHome = () => {
    closeMenu()
    dispatch(unsetCuitAccount())
    navigate('/')
  }

  return (
    <>
      <div className="navbar-container">
        <button type="button" onClick={goHome} className="navbar-title" aria-label="Facturama, ir al inicio">
          <img src="/white-facturama-logo.png" alt="" />
          <span>FACTURAMA</span>
        </button>
        <div className="navbar-cuit" ref={cuitContainer} onBlur={onCuitBlur}>
          <button
            type="button"
            ref={cuitTrigger}
            className="navbar-cuit-trigger"
            aria-expanded={openMenu === 'cuit'}
            aria-controls="navbar-cuit-menu"
            onClick={() => toggleMenu('cuit')}
          >
            <span className="navbar-cuit-info">
              <span>{selectedProfile?.fullname || 'Elegí un CUIT'}</span>
              {selectedProfile?.cuit && (
                <span className="navbar-cuit-number">{selectedProfile.cuit}</span>
              )}
            </span>
            <FontAwesomeIcon className="navbar-cuit-chevron" icon={faChevronDown} />
          </button>
          {openMenu === 'cuit' && (
            <CuitMenu
              id="navbar-cuit-menu"
              selectedId={selectedProfile?.id}
              onSelect={(profile) => {
                closeMenu();
                cuitTrigger.current?.focus();
                onSelectedProfile(profile);
              }}
            />
          )}
        </div>
        <div className="navbar-options">
          <button type="button" className="navbar-instructions" onClick={() => navigate('/overview')}>
            Visión global
          </button>
          <button type="button" className="navbar-instructions" onClick={() => navigate('/instructions')}>
            Instrucciones
            <FontAwesomeIcon className="navbar-question-icon" icon={faCircleQuestion} />
          </button>
          <a className="navbar-instructions" href={supportUrl} target="_blank" rel="noreferrer" title="Escribinos por WhatsApp">
            Soporte
          </a>
          <div className="navbar-user" ref={userContainer} onBlur={onUserBlur}>
            <button
              type="button"
              ref={userTrigger}
              className="navbar-user-trigger"
              aria-label="Menú de usuario"
              aria-expanded={openMenu === 'user'}
              aria-controls="navbar-user-menu"
              onClick={() => toggleMenu('user')}
            >
              <FontAwesomeIcon icon={faUser} />
            </button>
            {openMenu === 'user' && <NavBarProfile id="navbar-user-menu" onClose={closeMenu} />}
          </div>
        </div>
      </div>
      {paymentRequired && <div className='payment-required' onClick={() => navigate('/profile')}>
        Es necesario renovar la suscripción para poder seguir usando facturama
      </div>}
    </>
  );
};

export default Navbar;

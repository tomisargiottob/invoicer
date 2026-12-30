import { faChevronDown, faCircleQuestion, faUser } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { FocusEvent, useEffect, useRef, useState } from 'react';
import './index.css';
import CuitMenu from './CuitMenu';
import NavBarProfile from './NavBarProfile';
import { CuitAccount, unsetCuitAccount } from '../../store/CuitSlice';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';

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

  useEffect(() => {
    if (!openMenu) return;
    const container = openMenu === 'cuit' ? cuitContainer : userContainer;
    const trigger = openMenu === 'cuit' ? cuitTrigger : userTrigger;

    const onPointerDown = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) closeMenu();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      closeMenu();
      trigger.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  // Al salir del menú con Tab también se cierra
  const onMenuBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) closeMenu();
  };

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
        <div className="navbar-cuit" ref={cuitContainer} onBlur={onMenuBlur}>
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
          <div className="navbar-user" ref={userContainer} onBlur={onMenuBlur}>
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

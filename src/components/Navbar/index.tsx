import { faCircleQuestion , faUser } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import './index.css';
import NavBarProfile from './NavBarProfile';
import { CuitAccount, unsetCuitAccount } from '../../store/CuitSlice';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';

const Navbar = ({
  selectedProfile,
  onSelectedProfile,
  paymentRequired,
}: {
  selectedProfile?: CuitAccount;
  onSelectedProfile: (profile: CuitAccount) => void;
  paymentRequired: boolean
}) => {
  const [isProfileOpen, setProfileOpen] = useState(false);
  const dispatch = useDispatch()
  const navigate = useNavigate()

  const goHome = () => {
    dispatch(unsetCuitAccount())
    navigate('/')
  }

  return (
    <>
      <div className="navbar-container">
        <button type="button" onClick={goHome} className="navbar-title">
          <img src="/Facturama-white-complete.png" alt="Facturama, ir al inicio" />
        </button>
        <div className="navbar-options">
          <div className="instructions-container" onClick={()=> navigate('/instructions')}>
            <span>Instrucciones</span>
            <FontAwesomeIcon className="navbar-question-icon" icon={faCircleQuestion} />
          </div>
          <div
            className="navbar-user-container"
            onClick={() => setProfileOpen(!isProfileOpen)}
            aria-hidden="true"
          >
            <div className="navbar-user-info">
              <span>{selectedProfile?.fullname || 'Elegí una cuenta'}</span>
              {selectedProfile?.cuit && (
                <span className="navbar-user-info-cuit">{selectedProfile.cuit}</span>
              )}
            </div>
            <FontAwesomeIcon className="navbar-user-icon" icon={faUser} />
          </div>
        </div>
        {isProfileOpen && (
          <>
          <div className='modal-backdrop' onClick={() => setProfileOpen(false)}></div>
          <NavBarProfile
            setProfileOpen={setProfileOpen}
            onSelectedProfile={(profile) => {
              onSelectedProfile(profile);
              setProfileOpen(false);
            }}
          />
          </>
        )}
      </div>
      {paymentRequired && <div className='payment-required' onClick={() => navigate('/profile')}>
        Es necesario renovar la suscripción para poder seguir usando facturama
      </div>}
    </>
  );
};

export default Navbar;

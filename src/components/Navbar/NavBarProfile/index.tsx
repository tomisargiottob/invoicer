import './index.css';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { unsetCuitAccount } from '../../../store/CuitSlice';
import { useAppSelector } from '../../../store/store';
import { unsetUser } from '../../../store/UserSlice';

const NavBarProfile = ({ id, onClose }: { id: string; onClose: () => void }) => {
  const navigate = useNavigate();
  const user = useAppSelector((state) => state.user)
  const dispatch = useDispatch()

  const goTo = (path: string) => {
    onClose();
    navigate(path);
  };

  const onClickLogOut = () => {
    dispatch(unsetCuitAccount())
    dispatch(unsetUser())
    localStorage.removeItem("logged_user");
    navigate("/login");
  }

  return (
    <div id={id} className="navbar-menu navbar-profile-container">
      <div className="navbar-profile-user">
        <span>{user.name}</span>
        <span className="navbar-profile-email">{user.email}</span>
      </div>
      <button type="button" className="navbar-menu-item" onClick={() => goTo('/profile')}>
        Perfil
      </button>
      <button
        type="button"
        className="navbar-menu-item navbar-profile-instructions"
        onClick={() => goTo('/instructions')}
      >
        Instrucciones
      </button>
      <button type="button" className="navbar-menu-item" onClick={onClickLogOut}>
        Cerrar sesión
      </button>
    </div>
  );
};

export default NavBarProfile;

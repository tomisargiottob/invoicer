import '../../components/FormPage/index.css';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import CuitForm from '../../components/CuitForm';
import toast from '../../components/Toast';
import { createCuit, getUserCuits } from '../../requests/cuitRequests';
import { CuitAccount, CuitAccountInput } from '../../store/CuitSlice';
import { useAppSelector } from '../../store/store';
import { setUserCuitAccounts } from '../../store/UserSlice';
import { getWhatsAppUrl } from '../../utils/whatsapp';

const helpUrl = getWhatsAppUrl('¡Hola! Estoy agregando un CUIT y necesito ayuda para delegarles la facturación en ARCA.');

const NewProfile = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const user = useAppSelector((state) => state.user);

  const createProfile = async (cuit: CuitAccountInput) => {
    await createCuit({ user, cuit });
    const cuits: CuitAccount[] = await getUserCuits({ user });
    dispatch(setUserCuitAccounts({ cuitAccounts: cuits }));
    navigate('/');
    // Con un solo CUIT, el inicio entra directo
    toast.success(cuits.length === 1
      ? 'El CUIT se agregó'
      : 'El CUIT se agregó. Elegilo para ver cómo sigue la conexión con ARCA.');
  };

  return (
    <main className="form-page">
      <div className="form-page-content">
        <button type="button" className="form-page-back" onClick={() => navigate('/')}>
          ← Volver al inicio
        </button>
        <header className="form-page-header">
          <div>
            <h1>Agregar CUIT</h1>
            <p>Cargá los datos con los que vas a facturar.</p>
          </div>
        </header>
        <CuitForm
          submitLabel="Agregar CUIT"
          submittingLabel="Agregando…"
          onSubmit={createProfile}
          secondaryAction={(
            <a className="form-page-secondary" target="_blank" rel="noreferrer" href={helpUrl}>
              Pedir ayuda para conectar
            </a>
          )}
        />
      </div>
    </main>
  );
};

export default NewProfile;

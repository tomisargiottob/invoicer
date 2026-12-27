import '../../components/FormPage/index.css';
import { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import CuitForm from '../../components/CuitForm';
import toast from '../../components/Toast';
import { updateCuit } from '../../requests/cuitRequests';
import { CuitAccountInput, setActiveCuitAccount, unsetCuitAccount } from '../../store/CuitSlice';
import { useAppSelector } from '../../store/store';
import { setUserCuitAccounts } from '../../store/UserSlice';

const EditProfile = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const user = useAppSelector((state) => state.user);
  const cuit = useAppSelector((state) => state.cuit);

  useEffect(() => {
    // Al recargar la página se pierde el CUIT elegido
    if (!cuit.id) navigate('/');
  }, [cuit.id, navigate]);

  if (!cuit.id) return null;

  const saveProfile = async (profile: CuitAccountInput) => {
    const updated = await updateCuit({ user, id: cuit.id, cuit: profile });
    dispatch(setUserCuitAccounts({
      cuitAccounts: user.cuitAccounts.map((account) => (account.id === updated.id ? updated : account)),
    }));
    // Se descartan las facturas y la conexión: el inicio las vuelve a pedir con los datos nuevos
    dispatch(unsetCuitAccount());
    dispatch(setActiveCuitAccount({ cuit: updated }));
    navigate('/');
    toast.success('Los datos del CUIT se guardaron');
  };

  return (
    <main className="form-page">
      <div className="form-page-content">
        <button type="button" className="form-page-back" onClick={() => navigate('/')}>
          ← Volver al inicio
        </button>
        <header className="form-page-header">
          <div>
            <h1>Editar datos</h1>
            <p>{cuit.fullname} · CUIT {cuit.cuit}</p>
          </div>
        </header>
        <p>Los cambios se aplican a los comprobantes que emitas desde ahora. Los que ya emitiste no cambian.</p>
        <CuitForm
          key={cuit.id}
          initialData={cuit}
          submitLabel="Guardar cambios"
          submittingLabel="Guardando…"
          onSubmit={saveProfile}
        />
      </div>
    </main>
  );
};

export default EditProfile;

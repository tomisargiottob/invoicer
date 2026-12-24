import '../../components/FormPage/index.css';
import { useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import Toastify from 'toastify-js';
import { removeCuit } from '../../requests/cuitRequests';
import { CuitAccount, unsetCuitAccount } from '../../store/CuitSlice';
import { useAppSelector } from '../../store/store';
import { setUserCuitAccounts } from '../../store/UserSlice';

const RemoveCuit = ({ cuit }: { cuit: CuitAccount }) => {
  const dispatch = useDispatch();
  const user = useAppSelector((state) => state.user);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);

  const openDialog = () => {
    setError('');
    dialog.current?.showModal();
  };

  const onRemove = async () => {
    try {
      setError('');
      setRemoving(true);
      await removeCuit({ user, id: cuit.id });
    } catch (err) {
      setError('No se pudo eliminar el CUIT. Volvé a intentarlo.');
      setRemoving(false);
      return;
    }
    dialog.current?.close();
    dispatch(setUserCuitAccounts({ cuitAccounts: user.cuitAccounts.filter(({ id }) => id !== cuit.id) }));
    // Sin CUIT activo, el inicio vuelve a la selección de CUIT
    dispatch(unsetCuitAccount());
    Toastify({
      text: 'El CUIT se eliminó',
      style: {
        background: 'green',
        color: 'white',
      },
      position: 'center',
      duration: 3000,
    }).showToast();
  };

  return (
    <>
      <button type="button" className="home-delete-user" onClick={openDialog}>
        Eliminar este CUIT
      </button>
      <dialog ref={dialog} className="form-page-dialog" aria-labelledby="home-remove-cuit-title">
        <h2 id="home-remove-cuit-title">¿Eliminar {cuit.fullname}?</h2>
        <p>
          Se van a borrar el CUIT {cuit.cuit} y todas sus facturas, balances e integraciones. Esta acción no se
          puede deshacer.
        </p>
        {error && <div className="form-page-errors" role="alert">{error}</div>}
        <div className="form-page-actions">
          <button type="button" className="form-page-secondary" onClick={() => dialog.current?.close()}>
            Volver
          </button>
          <button type="button" className="form-page-dialog-confirm" onClick={onRemove} disabled={removing}>
            {removing ? 'Eliminando…' : 'Eliminar CUIT'}
          </button>
        </div>
      </dialog>
    </>
  );
};

export default RemoveCuit;

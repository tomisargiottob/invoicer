import '../FormPage/index.css';
import './index.css';
import { ReactNode } from 'react';
import { useDispatch } from 'react-redux';
import CuitHeader from '../CuitHeader';
import Navbar from '../Navbar';
import { setActiveCuitAccount, unsetCuitAccount } from '../../store/CuitSlice';
import { useAppSelector } from '../../store/store';

// Una de las pestañas de un CUIT. Al elegir otro CUIT se queda en la misma.
// La de facturas es layouts/Home, que además maneja la conexión con ARCA
const CuitPage = ({ className = '', children }: { className?: string; children: ReactNode }) => {
  const dispatch = useDispatch();
  const cuit = useAppSelector((state) => state.cuit);
  const paymentRequired = useAppSelector((state) => state.user.paymentRequired);

  return (
    <>
      <Navbar
        selectedProfile={cuit.id ? cuit : undefined}
        onSelectedProfile={(profile) => {
          if (profile.id === cuit.id) return;
          dispatch(unsetCuitAccount());
          dispatch(setActiveCuitAccount({ cuit: profile }));
        }}
        paymentRequired={paymentRequired}
      />
      <main className={`form-page cuit-page ${className}`}>
        <div className="form-page-content">
          {cuit.id && <CuitHeader profile={cuit} />}
          {children}
        </div>
      </main>
    </>
  );
};

export default CuitPage;

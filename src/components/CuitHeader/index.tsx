import './index.css';
import { useEffect, useRef } from 'react';
import { faPencil } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { NavLink, useNavigate } from 'react-router-dom';
import { getRegisterLabel } from '../../class/Profile/types/RegisterTypes';
import { CuitAccount } from '../../store/CuitSlice';
import { useAppSelector } from '../../store/store';

const tabs = [
  { to: '/', label: 'Facturas' },
  { to: '/sales', label: 'Ventas' },
  { to: '/recurringInvoices', label: 'Recurrentes' },
  { to: '/customers', label: 'Clientes' },
  { to: '/products', label: 'Productos' },
  { to: '/invoiceDesign', label: 'Diseño de factura' },
  { to: '/integrations', label: 'Integraciones' },
];

// Los datos del CUIT elegido y sus pantallas. La conexión con ARCA se comprueba solo en Facturas:
// en las demás, mientras no se conozca, no se muestra
const CuitHeader = ({ profile, isConnecting = false }: { profile: CuitAccount; isConnecting?: boolean }) => {
  const navigate = useNavigate();
  const cuit = useAppSelector((state) => state.cuit);
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    // En el celular las pestañas no entran: se desplaza hasta la actual
    const current = nav.current?.querySelector<HTMLElement>('[aria-current]');
    if (current) nav.current!.scrollLeft = current.offsetLeft - (nav.current!.clientWidth - current.offsetWidth) / 2;
  }, []);

  const renderConnection = () => {
    if (cuit.tokenExpires && new Date(cuit.tokenExpires) >= new Date()) {
      return <span className="cuit-header-connection cuit-header-connection-ok">Conectado a ARCA</span>;
    }
    if (cuit.connectionError) return <span className="cuit-header-connection">Sin conexión con ARCA</span>;
    return isConnecting && <span className="cuit-header-connection cuit-header-connection-pending">Conectando…</span>;
  };

  return (
    <header className="cuit-header">
      <div className="cuit-header-info">
        <div>
          <div className="cuit-header-title">
            <h1>{profile.fullname}</h1>
            <button
              type="button"
              className="cuit-header-edit"
              aria-label="Editar datos del CUIT"
              title="Editar datos"
              disabled={!cuit.id}
              onClick={() => navigate('/editProfile')}
            >
              <FontAwesomeIcon icon={faPencil} />
            </button>
          </div>
          <p>CUIT {profile.cuit} · {getRegisterLabel(profile)}</p>
        </div>
        {renderConnection()}
      </div>
      <nav className="cuit-header-tabs" aria-label="Pantallas del CUIT" ref={nav}>
        {tabs.map(({ to, label }) => <NavLink key={to} to={to} end>{label}</NavLink>)}
      </nav>
    </header>
  );
};

export default CuitHeader;

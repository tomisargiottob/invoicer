import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '../../components/Button';
import { CuitAccount } from '../../store/CuitSlice';
import { useAppSelector } from '../../store/store';
import { getWhatsAppUrl } from '../../utils/whatsapp';

// Se muestra cuando un CUIT que se conecta por delegación todavía no puede facturar
const DelegationStatus = ({ cuit, error, onRetry }: { cuit: CuitAccount, error: string, onRetry: () => Promise<unknown> }) => {
  const navigate = useNavigate();
  const email = useAppSelector((state) => state.user.email);
  const [retrying, setRetrying] = useState(false);

  const retry = async () => {
    setRetrying(true);
    await onRetry();
    setRetrying(false);
  };

  // El error de ese CUIT es el de su certificado, que ya no importa
  const isSwitching = !cuit.delegated;

  return (
    <section className="home-panel home-delegation" aria-labelledby="home-delegation-title">
      <h2 id="home-delegation-title">
        {isSwitching ? 'Falta confirmar el cambio a delegación' : 'Este CUIT todavía no está conectado con ARCA'}
      </h2>
      <p role="status">
        {isSwitching
          ? 'Autorizá a Facturama en ARCA, como explica el paso 2 de las instrucciones, y envianos la constancia F3283/E por WhatsApp. Cuando te confirmemos, volvé a comprobar.'
          : error}
      </p>
      {!isSwitching && (
        <p>
          Mientras esperás, podés probar Facturama en <Link className="home-demo-link" to="/demo">una cuenta de ejemplo</Link>.
        </p>
      )}
      <div className="home-actions">
        <Button className="home-link-button" onClick={() => navigate('/instructions')}>Ver instrucciones</Button>
        <a
          className="home-delegation-link"
          href={getWhatsAppUrl(`¡Hola! Ya delegué la facturación en ARCA. Mi CUIT es ${cuit.cuit} y el correo de mi cuenta es ${email}. Les envío la constancia F3283/E.`)}
          target="_blank"
          rel="noreferrer"
        >
          Avisar por WhatsApp
        </a>
        <Button className="home-primary-button" onClick={retry} disabled={retrying}>
          {retrying ? 'Comprobando…' : 'Volver a comprobar'}
        </Button>
      </div>
    </section>
  );
};

export default DelegationStatus;

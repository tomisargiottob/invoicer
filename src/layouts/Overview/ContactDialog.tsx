import { useRef, useState } from 'react';
import type { CuitOverview } from '../../requests/cuitRequests';
import { getClientWhatsAppUrl } from '../../utils/whatsapp';

export interface Contact {
  cuit: CuitOverview;
  message: string;
}

interface ContactDialogProps {
  /** Lo que se hace, sin a quiénes: "Avisar" */
  action: string;
  contacts: Contact[];
}

// WhatsApp no deja mandar un mensaje distinto a cada uno de una sola vez: se abre un chat por cliente
const ContactDialog = ({ action, contacts }: ContactDialogProps) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const [openedIds, setOpenedIds] = useState<string[]>([]);

  if (!contacts.length) return null;

  return (
    <>
      <button type="button" className="button form-page-submit overview-contact-all" onClick={() => dialog.current?.showModal()}>
        {contacts.length === 1 ? action : `${action} a los ${contacts.length}`} por WhatsApp
      </button>
      <dialog ref={dialog} className="form-page-dialog" aria-labelledby="overview-contact-title">
        <h2 id="overview-contact-title">{action} por WhatsApp</h2>
        <p>Se abre un chat por cliente con el mensaje escrito. Podés cambiarlo antes de enviarlo.</p>
        <ul className="overview-contacts">
          {contacts.map(({ cuit, message }) => (
            <li key={cuit.id}>
              <span>
                <strong>{cuit.fullname}</strong>
                <span className="overview-detail">{cuit.phone ?? 'Sin WhatsApp guardado: elegís el contacto'}</span>
              </span>
              <a
                className="overview-contact"
                href={getClientWhatsAppUrl(cuit.phone, message)}
                target="_blank"
                rel="noreferrer"
                aria-label={`Abrir chat de ${cuit.fullname}${openedIds.includes(cuit.id) ? ', ya abierto' : ''}`}
                onClick={() => setOpenedIds((ids) => [...ids, cuit.id])}
              >
                {openedIds.includes(cuit.id) ? '✓ Abierto' : 'Abrir chat'}
              </a>
            </li>
          ))}
        </ul>
        <div className="form-page-actions">
          <button type="button" className="form-page-secondary" onClick={() => dialog.current?.close()}>Cerrar</button>
        </div>
      </dialog>
    </>
  );
};

export default ContactDialog;

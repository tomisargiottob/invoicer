import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { jsPDF } from 'jspdf';
import toast from '../Toast';
import { faPrint, faSpinner } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import Invoice from '../../class/Invoice/Invoice';
import InvoiceV1 from '../../class/Invoice/InvoiceV1';
import StatusTypes from '../../class/Invoice/types/StatusTypes';
import { invoiceTypeLabel } from '../../class/Invoice/types/InvoiceTypes';
import { getInvoicePdf } from '../../requests/invoiceRequests';
import { demoProfile } from '../../demo/session';
import { CuitAccount } from '../../store/CuitSlice';
import { useAppSelector } from '../../store/store';
import { User } from '../../store/UserSlice';
import PDFDownload from '.';

// Sin la aprobación de AFIP no hay CAE, y sin CAE el comprobante no es válido
export const isPrintable = (invoice: Invoice | InvoiceV1) => invoice.status === StatusTypes.PROCESSED;

const SHEET_PADDING = 5;

// Si el fin de la hoja corta los totales o el CAE, pasa todo el bloque a la hoja siguiente.
// La altura depende de cómo se parten las descripciones, por eso hay que medirla en el documento.
const keepTotalsTogether = (container: HTMLElement, pageHeight: number) => {
  container.style.cssText = 'position: absolute; top: 0; left: -10000px;';
  document.body.appendChild(container);
  for (const copy of Array.from(container.children)) {
    const totals = copy.querySelector<HTMLElement>('.invoiceTotal')!;
    const copyTop = copy.getBoundingClientRect().top;
    const top = totals.getBoundingClientRect().top - copyTop;
    const bottom = copy.lastElementChild!.getBoundingClientRect().bottom - copyTop;
    const nextPageTop = (Math.floor(top / pageHeight) + 1) * pageHeight;
    if (bottom > nextPageTop) totals.style.marginTop = `${nextPageTop + SHEET_PADDING - top}px`;
  }
  container.remove();
};

// Sin el punto final de "S.A.", que se juntaría con el de la extensión
const getFileName = (invoice: Invoice | InvoiceV1, cuit: CuitAccount) =>
  `${invoiceTypeLabel(invoice.invoiceType)} N${invoice.number} ${cuit.fullname}`.replace(/\.$/, '') + '.pdf';

// Las facturas v1 se arman en el navegador: el servidor solo genera el PDF de las actuales
const downloadInvoiceV1 = async (invoice: InvoiceV1, cuit: CuitAccount) => {
  const doc = new jsPDF({ format: 'a4', unit: 'px' });
  const container = document.createElement('div');
  container.innerHTML = renderToStaticMarkup(<PDFDownload invoice={invoice} cuit={cuit} />);
  const pageHeight = doc.internal.pageSize.getHeight();
  keepTotalsTogether(container, pageHeight);
  // Cada copia (original, duplicado, triplicado) empieza en una hoja nueva
  for (const [index, copy] of Array.from(container.children).entries()) {
    const usedPages = index === 0 ? 0 : doc.getNumberOfPages();
    await doc.html(copy as HTMLElement, {
      y: usedPages * pageHeight,
      // Sin fondo: si solo el margen inferior pasa de hoja, el fondo agregaría una en blanco
      html2canvas: { backgroundColor: null },
    });
  }
  doc.save(getFileName(invoice, cuit));
};

// El mismo PDF que se envía por correo, con sus tres copias
const downloadInvoice = async (invoice: Invoice, cuit: CuitAccount, user: User) => {
  const url = URL.createObjectURL(await getInvoicePdf({ user, cuit: cuit.id, invoiceId: invoice._id! }));
  const link = document.createElement('a');
  link.href = url;
  // En la cuenta de ejemplo el PDF es siempre el mismo, no el de esta factura
  link.download = demoProfile ? 'Factura de ejemplo.pdf' : getFileName(invoice, cuit);
  link.click();
  // Después de un momento: algunos navegadores leen el archivo más tarde
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};

interface PrintInvoiceButtonProps {
  invoice: Invoice | InvoiceV1;
  cuit: CuitAccount;
  className?: string;
  iconOnly?: boolean;
}

const PrintInvoiceButton = ({ invoice, cuit, className, iconOnly }: PrintInvoiceButtonProps) => {
  const user = useAppSelector((state) => state.user);
  const [printing, setPrinting] = useState(false);

  // Los datos con los que se emitió, aunque después se haya editado el CUIT
  const issuer = { ...cuit, ...invoice.issuer };

  const handlePrint = async () => {
    setPrinting(true);
    try {
      await (invoice.version === 'v1'
        ? downloadInvoiceV1(invoice as InvoiceV1, issuer)
        : downloadInvoice(invoice as Invoice, issuer, user));
    } catch (err) {
      console.error(err);
      toast.error('No se pudo generar el PDF. Intentá de nuevo');
    } finally {
      setPrinting(false);
    }
  };

  const label = `${invoiceTypeLabel(invoice.invoiceType)} ${invoice.number}`;

  return (
    <button
      type="button"
      className={className}
      disabled={printing}
      onClick={handlePrint}
      {...(iconOnly && {
        'aria-label': printing ? `Generando PDF de ${label}` : `Imprimir ${label}`,
        title: 'Imprimir',
      })}
    >
      {iconOnly
        ? <FontAwesomeIcon icon={printing ? faSpinner : faPrint} spin={printing} />
        : printing ? 'Generando PDF…' : 'Imprimir'}
    </button>
  );
};

export default PrintInvoiceButton;

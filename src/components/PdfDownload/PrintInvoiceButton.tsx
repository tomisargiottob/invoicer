import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { jsPDF } from 'jspdf';
import Toastify from 'toastify-js';
import { faPrint, faSpinner } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import Invoice from '../../class/Invoice/Invoice';
import InvoiceV1 from '../../class/Invoice/InvoiceV1';
import StatusTypes from '../../class/Invoice/types/StatusTypes';
import { invoiceTypeLabel } from '../../class/Invoice/types/InvoiceTypes';
import { CuitAccount } from '../../store/CuitSlice';
import PDFDownload from '.';
import PDFDownloadV2 from './PdfDownloadV2';

// Sin la aprobación de AFIP no hay CAE, y sin CAE el comprobante no es válido
export const isPrintable = (invoice: Invoice | InvoiceV1) => invoice.status === StatusTypes.PROCESSED;

const downloadInvoice = async (invoice: Invoice | InvoiceV1, cuit: CuitAccount) => {
  const doc = new jsPDF({ format: 'a4', unit: 'px' });
  const container = document.createElement('div');
  container.innerHTML = renderToStaticMarkup(
    invoice.version === 'v1'
      ? <PDFDownload invoice={invoice as InvoiceV1} cuit={cuit} />
      : <PDFDownloadV2 invoice={invoice as Invoice} cuit={cuit} />
  );
  // Cada copia (original, duplicado, triplicado) empieza en una hoja nueva
  const pageHeight = doc.internal.pageSize.getHeight();
  for (const [index, copy] of Array.from(container.children).entries()) {
    const usedPages = index === 0 ? 0 : doc.getNumberOfPages();
    await doc.html(copy as HTMLElement, {
      y: usedPages * pageHeight,
      // Sin fondo: si solo el margen inferior pasa de hoja, el fondo agregaría una en blanco
      html2canvas: { backgroundColor: null },
    });
  }
  // Sin el punto final de "S.A.", que se juntaría con el de la extensión
  const fileName = `${invoiceTypeLabel(invoice.invoiceType)} N${invoice.number} ${cuit.fullname}`.replace(/\.$/, '');
  doc.save(`${fileName}.pdf`);
};

interface PrintInvoiceButtonProps {
  invoice: Invoice | InvoiceV1;
  cuit: CuitAccount;
  className?: string;
  iconOnly?: boolean;
}

const PrintInvoiceButton = ({ invoice, cuit, className, iconOnly }: PrintInvoiceButtonProps) => {
  const [printing, setPrinting] = useState(false);

  const handlePrint = async () => {
    setPrinting(true);
    try {
      await downloadInvoice(invoice, cuit);
    } catch (err) {
      console.error(err);
      Toastify({
        text: 'No se pudo generar el PDF. Intentá de nuevo',
        style: { background: '#b42318', color: 'white' },
        position: 'center',
        duration: 3000,
      }).showToast();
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

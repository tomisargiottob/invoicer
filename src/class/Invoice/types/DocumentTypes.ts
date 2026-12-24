// Tipos de documento del receptor, con los códigos de AFIP.
export const DNI_DOCUMENT_TYPE = '96';
export const CUIT_DOCUMENT_TYPE = '80';
export const FINAL_CONSUMER_DOCUMENT_TYPE = '99';

// Lo que se envía a AFIP cuando no se identifica al destinatario
export const FINAL_CONSUMER_RECIPIENT = {
  destinatary: 'Consumidor Final',
  destinataryDocument: '0',
};

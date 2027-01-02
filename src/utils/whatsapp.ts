export const getWhatsAppUrl = (text: string) => `https://api.whatsapp.com/send?phone=5493516808415&text=${encodeURIComponent(text)}`;

export const supportUrl = getWhatsAppUrl('¡Hola! Necesito ayuda con Facturama.');

// El chat de un cliente, con el teléfono como lo guarda utils/phone.ts. Sin teléfono, WhatsApp deja elegir el contacto
export const getClientWhatsAppUrl = (phone: string | null | undefined, text: string) =>
  `https://api.whatsapp.com/send?${phone ? `phone=549${phone}&` : ''}text=${encodeURIComponent(text)}`;

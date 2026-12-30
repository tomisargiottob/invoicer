export const PHONE_ERROR = 'Ingresá el WhatsApp con código de área, sin el 0 ni el 15. Por ejemplo, 351 1234567.';

// Código de área y número, 10 dígitos: sin +54, 9, 0 ni 15. Si no es válido devuelve null.
// Las reglas se repiten en el backend (utils/phone.js)
export const parsePhone = (value: string) => {
  let phone = value.replace(/[\s().+-]/g, '');
  [/^54/, /^9/, /^0/].forEach((prefix) => {
    if (phone.length > 10) phone = phone.replace(prefix, '');
  });
  return /^(?!15)[1-9]\d{9}$/.test(phone) ? phone : null;
};

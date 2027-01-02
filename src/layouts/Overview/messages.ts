import { getCategoryFor } from '../../class/Profile/types/MonotributoCategories';
import type { CuitOverview, VatReturn } from '../../requests/cuitRequests';
import { convertDateToDDMMAAAASeparated2, formatRoundedCurrency } from '../../utils/utils';
import { getNextRecategorization, getPeriodMonth, LimitStatus } from './status';

// Lo que se le escribe a cada cliente. Se puede cambiar en WhatsApp antes de enviarlo

export const getLimitMessage = ({ fullname, billed }: CuitOverview, { category, limit, remaining }: LimitStatus) => {
  const summary = `¡Hola! Te escribo por el Monotributo de ${fullname}. En los últimos 12 meses facturó ${formatRoundedCurrency(billed)} y el tope de la categoría ${category} es ${formatRoundedCurrency(limit)}.`;
  if (remaining >= 0) return `${summary} Quedan ${formatRoundedCurrency(remaining)} hasta el tope. Avisame antes de hacer una factura grande, así lo vemos.`;
  const matching = getCategoryFor(billed);
  return matching
    ? `${summary} Por lo facturado le corresponde la categoría ${matching}. ¿Lo vemos antes de la recategorización de ${getNextRecategorization()}?`
    : `${summary} Superó el tope máximo del Monotributo. ¿Lo vemos cuanto antes?`;
};

export const getPurchasesMessage = ({ fullname }: CuitOverview, { period, dueDate }: VatReturn, isOverdue: boolean) => {
  const due = dueDate ? ` ${isOverdue ? 'Venció' : 'Vence'} el ${convertDateToDDMMAAAASeparated2(dueDate)}.` : '';
  return `¡Hola! Para preparar el IVA de ${getPeriodMonth(period)} de ${fullname} necesito las facturas de compra del mes.${due} ¿Me las pasás?`;
};

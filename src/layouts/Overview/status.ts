import StatusTypes from '../../class/Invoice/types/StatusTypes';
import { monotributoLimits } from '../../class/Profile/types/MonotributoCategories';
import { RegisterTypes } from '../../class/Profile/types/RegisterTypes';
import type { CuitOverview } from '../../requests/cuitRequests';

export type Level = 'ok' | 'warning' | 'danger';

export interface Problem {
  level: Level;
  label: string;
  /** Las facturas de este estado son las que hay que revisar */
  invoicesStatus?: StatusTypes;
  /** La pantalla donde se resuelve, si no es el inicio */
  path?: string;
}

// Porcentajes del tope de la categoría
export const WARNING_PERCENT = 80;
const DANGER_PERCENT = 90;

const EXPIRATION_WARNING = 30 * 24 * 60 * 60 * 1000;

export const isMonotributista = ({ registerType }: CuitOverview) => registerType === RegisterTypes.MONOTRIBUTO;

// La categoría es opcional: sin ella no hay tope contra el cual comparar
export const getLimitStatus = ({ monotributoCategory, billed }: CuitOverview) => {
  if (!monotributoCategory) return undefined;
  const limit = monotributoLimits[monotributoCategory];
  // Las notas de crédito pueden dejar el total en negativo
  const percent = Math.max((billed / limit) * 100, 0);
  const getLevel = (): Problem => {
    if (billed > limit) return { level: 'danger', label: 'Superó el tope' };
    if (percent >= DANGER_PERCENT) return { level: 'danger', label: 'Muy cerca del tope' };
    if (percent >= WARNING_PERCENT) return { level: 'warning', label: 'Cerca del tope' };
    return { level: 'ok', label: '' };
  };
  return { ...getLevel(), percent, remaining: limit - billed };
};

// El vencimiento es un instante, no un día guardado como medianoche UTC
const formatExpiration = (date: Date) => date.toLocaleDateString('es-AR', {
  day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Argentina/Buenos_Aires',
});

// Lo que se sabe sin consultar a ARCA: una falla de conexión se ve recién al entrar al CUIT
export const getProblems = ({ certificateExpiresAt, delegationPending, pendingInvoices, rejectedInvoices, invoicesToApprove }: CuitOverview) => {
  const problems: Problem[] = [];
  if (certificateExpiresAt) {
    const expiration = new Date(certificateExpiresAt);
    const timeLeft = expiration.getTime() - Date.now();
    if (timeLeft <= 0) problems.push({ level: 'danger', label: 'Certificado vencido' });
    else if (timeLeft <= EXPIRATION_WARNING) problems.push({ level: 'warning', label: `Certificado vence el ${formatExpiration(expiration)}` });
  }
  if (delegationPending) problems.push({ level: 'warning', label: 'Delegación sin confirmar' });
  if (invoicesToApprove) problems.push({ level: 'warning', label: `${invoicesToApprove} para aprobar`, path: '/recurringInvoices' });
  if (pendingInvoices) {
    problems.push({
      level: 'warning',
      label: pendingInvoices === 1 ? '1 factura pendiente' : `${pendingInvoices} facturas pendientes`,
      invoicesStatus: StatusTypes.PENDING,
    });
  }
  if (rejectedInvoices) problems.push({ level: 'warning', label: rejectedInvoices === 1 ? '1 rechazada este mes' : `${rejectedInvoices} rechazadas este mes` });
  return problems;
};

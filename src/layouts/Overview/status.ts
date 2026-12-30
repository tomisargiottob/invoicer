import StatusTypes from '../../class/Invoice/types/StatusTypes';
import { monotributoLimits } from '../../class/Profile/types/MonotributoCategories';
import { RegisterTypes } from '../../class/Profile/types/RegisterTypes';
import type { CuitOverview, VatReturn } from '../../requests/cuitRequests';
import { getArgentineToday } from '../../utils/utils';

/** Los colores del semáforo */
export type Light = 'danger' | 'warning' | 'ok';

export interface Problem {
  level: 'warning' | 'danger';
  label: string;
  /** Las facturas de este estado son las que hay que revisar */
  invoicesStatus?: StatusTypes;
  /** La pantalla donde se resuelve, si no es el inicio */
  path?: string;
}

// Porcentaje del tope de la categoría
export const WARNING_PERCENT = 80;
// Días hasta el vencimiento del IVA
export const URGENT_DAYS = 5;

const DAY = 24 * 60 * 60 * 1000;
const EXPIRATION_WARNING = 30 * DAY;

export const isMonotributista = ({ registerType }: CuitOverview) => registerType === RegisterTypes.MONOTRIBUTO;

// La categoría es opcional: sin ella no hay tope contra el cual comparar
export const getLimitStatus = ({ monotributoCategory: category, billed }: CuitOverview) => {
  if (!category) return undefined;
  const limit = monotributoLimits[category];
  // Las notas de crédito pueden dejar el total en negativo
  const percent = Math.max((billed / limit) * 100, 0);
  const getLight = (): Light => {
    if (billed > limit) return 'danger';
    return percent >= WARNING_PERCENT ? 'warning' : 'ok';
  };
  return { light: getLight(), category, limit, percent, remaining: limit - billed };
};

export type LimitStatus = NonNullable<ReturnType<typeof getLimitStatus>>;

// La recategorización es en enero y en julio
export const getNextRecategorization = () => {
  const month = getArgentineToday().getUTCMonth();
  return month >= 1 && month <= 6 ? 'julio' : 'enero';
};

const lightOrder: Light[] = ['danger', 'warning', 'ok'];
export const compareLights = (previous: Light, next: Light) => lightOrder.indexOf(previous) - lightOrder.indexOf(next);

// Las compras cargadas antes de que termine el mes pueden estar incompletas: todavía faltan
export const getVatStatus = ({ dueDate, purchases }: VatReturn): { light: Light; label: string; daysLeft: number | null } => {
  const daysLeft = dueDate ? Math.round((new Date(dueDate).getTime() - getArgentineToday().getTime()) / DAY) : null;
  if (purchases?.complete) return { light: 'ok', label: 'Listo', daysLeft };
  if (daysLeft !== null && daysLeft < 0) return { light: 'danger', label: 'Venció', daysLeft };
  if (daysLeft !== null && daysLeft <= URGENT_DAYS) return { light: 'danger', label: 'Vence ya', daysLeft };
  return { light: 'warning', label: 'Faltan compras', daysLeft };
};

// "diciembre", a partir de 2026-12
export const getPeriodMonth = (period: string) => new Date(`${period}-01`).toLocaleDateString('es-AR', { month: 'long', timeZone: 'UTC' });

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

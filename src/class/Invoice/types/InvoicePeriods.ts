import { getArgentineToday } from '../../../utils/utils';

export type InvoicePeriod = 'THIS_MONTH' | 'LAST_MONTH' | 'LAST_30_DAYS' | 'LAST_12_MONTHS';

export const invoicePeriodNames: Record<InvoicePeriod, string> = {
  THIS_MONTH: 'Este mes',
  LAST_MONTH: 'Mes anterior',
  LAST_30_DAYS: 'Últimos 30 días',
  LAST_12_MONTHS: 'Últimos 12 meses',
};

export const invoicePeriods = Object.keys(invoicePeriodNames) as InvoicePeriod[];

const toDay = (date: Date) => date.toISOString().slice(0, 10);

// Primer y último día del período, como AAAA-MM-DD. Sin último día, incluye las facturas con fecha futura
export const getPeriodDates = (period: InvoicePeriod | '' | undefined): { dateFrom?: string; dateTo?: string } => {
  const today = getArgentineToday();
  const [year, month, day] = [today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()];
  switch (period) {
    case 'THIS_MONTH':
      return { dateFrom: toDay(new Date(Date.UTC(year, month, 1))), dateTo: toDay(new Date(Date.UTC(year, month + 1, 0))) };
    case 'LAST_MONTH':
      return { dateFrom: toDay(new Date(Date.UTC(year, month - 1, 1))), dateTo: toDay(new Date(Date.UTC(year, month, 0))) };
    case 'LAST_30_DAYS':
      return { dateFrom: toDay(new Date(Date.UTC(year, month, day - 29))) };
    case 'LAST_12_MONTHS':
      return { dateFrom: toDay(new Date(Date.UTC(year - 1, month, day))) };
    default:
      return {};
  }
};

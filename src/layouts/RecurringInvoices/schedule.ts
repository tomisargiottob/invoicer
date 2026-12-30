// Las reglas se repiten en el backend (utils/schedule.js). Si cambia una, cambiar la otra.
// Todas las fechas son días guardados como medianoche UTC
export type Schedule =
  | { unit: 'WEEK'; interval: number; weekday: number }
  | { unit: 'MONTH'; interval: number; monthDay: number };

const DAY = 24 * 60 * 60 * 1000;

export const MAX_INTERVAL = 12;

// Desde el domingo, que es 0
export const weekdays = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'];

// Si el mes no tiene ese día, el último
const addMonths = (date: Date, months: number, monthDay: number) => {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(monthDay, lastDay)));
};

const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY);

// La primera fecha que corresponde, desde el día indicado inclusive
export const getFirstDate = (schedule: Schedule, from: Date) => {
  if (schedule.unit === 'WEEK') return addDays(from, (schedule.weekday - from.getUTCDay() + 7) % 7);
  const sameMonth = addMonths(from, 0, schedule.monthDay);
  return sameMonth < from ? addMonths(from, 1, schedule.monthDay) : sameMonth;
};

export const getNextDate = (schedule: Schedule, date: Date) => (schedule.unit === 'WEEK'
  ? addDays(date, schedule.interval * 7)
  : addMonths(date, schedule.interval, schedule.monthDay));

export const describeSchedule = (schedule: Schedule) => {
  const { interval } = schedule;
  if (schedule.unit === 'WEEK') {
    return `${interval === 1 ? 'Todas las semanas' : `Cada ${interval} semanas`}, los ${weekdays[schedule.weekday]}`;
  }
  return `${interval === 1 ? 'Todos los meses' : `Cada ${interval} meses`}, el día ${schedule.monthDay}`;
};

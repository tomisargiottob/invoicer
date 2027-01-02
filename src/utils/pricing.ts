// Los precios vienen del backend, en pesos por mes (expenseTrackerServer/src/constants/pricing.js)
export interface Plan {
  // Desde qué cantidad de CUIT se cobra
  from: number;
  // Cuántos CUIT incluye
  cuits: number;
  price: number;
}

export interface Pricing {
  cuitPrice: number;
  extraCuitPrice: number;
  maxCuits: number;
  plans: Plan[];
}

// Cuánto se cobra por una cantidad de CUIT y cuántos se habilitan: si el plan incluye más, valen todos.
// La misma cuenta está en el backend (utils/pricing.js): si cambia una, cambiar la otra
export function getQuote(amount: number, { cuitPrice, extraCuitPrice, plans }: Pricing) {
  const plan = plans.filter(({ from }) => from <= amount).pop();
  if (!plan) return { cuits: amount, price: amount * cuitPrice, plan, extraCuits: 0 };
  const extraCuits = Math.max(amount - plan.cuits, 0);
  return { cuits: plan.cuits + extraCuits, price: plan.price + extraCuits * extraCuitPrice, plan, extraCuits };
}

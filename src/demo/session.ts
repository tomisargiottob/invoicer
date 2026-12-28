// La cuenta de ejemplo: las pantallas reales, con las respuestas de demo/server.ts en lugar del backend.
// Dura lo que la pestaña. Entrar y salir recarga la página, para no mezclar datos reales y de ejemplo

export type DemoProfile = 'accountant' | 'business' | 'monotributo';

const STORAGE_KEY = 'demo_profile';

// Pantallas de la cuenta real: al abrirlas termina la demo
const REAL_PATHS = ['/demo', '/login', '/register', '/tiendanube/callback', '/mercadolibre/callback', '/mercadopago/callback'];

export const demoProfiles: Record<DemoProfile, {
  /** El valor de ?perfil= en los enlaces de la landing */
  slug: string;
  title: string;
  description: string;
  suggestion: string;
  /** En el celular no está la carga masiva */
  mobileSuggestion: string;
}> = {
  accountant: {
    slug: 'contador',
    title: 'Soy contador o tengo un estudio',
    description: 'Facturo por varios clientes, cada uno con su CUIT.',
    suggestion: 'Elegí un CUIT y probá la carga masiva.',
    mobileSuggestion: 'Elegí un CUIT y creá una factura.',
  },
  business: {
    slug: 'negocio',
    title: 'Tengo un negocio o vendo por internet',
    description: 'Vendo por Tiendanube o Mercado Libre, o cobro con Mercado Pago.',
    suggestion: 'Entrá a Ventas y facturá varias juntas.',
    mobileSuggestion: 'Entrá a Ventas y facturá varias juntas.',
  },
  monotributo: {
    slug: 'monotributista',
    title: 'Soy monotributista',
    description: 'Facturo mis trabajos y quiero saber cuánto me falta para el tope.',
    suggestion: 'Mirá cuánto te falta para el tope y probá la carga masiva.',
    mobileSuggestion: 'Mirá cuánto te falta para el tope y creá una factura.',
  },
};

const isDemoProfile = (value: string | null): value is DemoProfile => value !== null && value in demoProfiles;

const readProfile = () => {
  if (REAL_PATHS.includes(window.location.pathname.replace(/\/+$/, ''))) sessionStorage.removeItem(STORAGE_KEY);
  const stored = sessionStorage.getItem(STORAGE_KEY);
  return isDemoProfile(stored) ? stored : null;
};

// Se lee una sola vez: mientras la página esté abierta no puede pasar de ejemplo a real, ni al revés
export const demoProfile = readProfile();

export const getProfileBySlug = (slug: string | null) =>
  (Object.keys(demoProfiles) as DemoProfile[]).find((profile) => demoProfiles[profile].slug === slug);

// Con replace, "Atrás" vuelve a la página anterior a /demo
export const startDemo = (profile: DemoProfile, { replace = false } = {}) => {
  sessionStorage.setItem(STORAGE_KEY, profile);
  window.location[replace ? 'replace' : 'assign']('/');
};

export const leaveDemo = (url: string) => {
  sessionStorage.removeItem(STORAGE_KEY);
  window.location.assign(url);
};

// Quien ya tiene cuenta vuelve a la suya. La sesión real no se toca durante la demo
export const hasAccount = localStorage.getItem('logged_user') !== null;
export const accountLabel = hasAccount ? 'Volver a mi cuenta' : 'Crear mi cuenta';
export const goToAccount = () => leaveDemo(hasAccount ? '/' : '/register');

// Sin cuenta, salir lleva a la landing
const LANDING_URL = 'https://facturama.com.ar/';
export const exitDemo = () => leaveDemo(hasAccount ? '/' : LANDING_URL);

import axios from "axios";
import { User } from "../store/UserSlice";

const api = axios.create({
    baseURL: import.meta.env.VITE_SERVER_URL || "http://localhost:5000/api",
});

// Junta los datos del usuario con los de su suscripción, que el backend devuelve por separado
export function toUser({ user, token, paymentRequired, hasSubscription, payerEmail, maxCuits, cuitPrice }: { user: User } & Pick<User, 'token' | 'paymentRequired' | 'hasSubscription' | 'payerEmail' | 'maxCuits' | 'cuitPrice'>): User {
    return { ...user, token, paymentRequired, hasSubscription, payerEmail, maxCuits, cuitPrice }
}

export async function login(values: {email: string, password: string}) {
    const response = await api.post('/users/login', values);
    return response.data
}

export interface RegisterValues {
    name: string
    organization: string
    email: string
    password: string
}

export async function register(values: RegisterValues) {
    await api.post('/users/register', values);
}

export function getErrorMessage(error: unknown, fallback: string) {
    if (!axios.isAxiosError(error)) return fallback
    if (!error.response) return 'No se pudo conectar con el servidor. Revisá tu conexión e intentá de nuevo'
    return error.response.data?.message || fallback
}

export async function getUserData(token: string) {
    const response = await api.get('/users', {headers: {Authorization: token}} );
    return response.data
}

const CONNECTION_PATHS = ['/tiendanube/callback', '/mercadolibre/callback', '/mercadopago/callback']

// Después de ingresar se retoma la conexión con un canal de venta. Las demás pantallas dependen del CUIT elegido, que se pierde al salir
export function getLoginDestination(state?: { from?: string } | null) {
    const from = state?.from
    return from && CONNECTION_PATHS.some((path) => from.startsWith(path)) ? from : '/'
}

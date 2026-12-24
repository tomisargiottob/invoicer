import axios from "axios";

const api = axios.create({
    baseURL: import.meta.env.VITE_SERVER_URL || "http://localhost:5000/api",
});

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

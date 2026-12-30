import { createApi } from "./api";
import { User } from "../store/UserSlice";

const api = createApi();

export interface Customer {
    id: string
    name: string
    // DNI, CUIT o, si no tiene documento, consumidor final. Ver class/Invoice/types/DocumentTypes.ts
    documentType: string
    // Solo números. Vacío si no tiene: solo puede pasar con un consumidor final
    document: string
    vatCondition: number
    // Vacío si no tiene
    email: string
}

export interface Product {
    id: string
    name: string
    // Con IVA incluido, igual que en los ítems de la factura
    unitValue: number
    iva: string
}

// Los clientes y productos son de cada CUIT
export interface Catalog {
    customers: Customer
    products: Product
}

interface CatalogRequest<T extends keyof Catalog> {
    user: User
    cuit: string
    type: T
}

const getUrl = ({ user, cuit, type }: CatalogRequest<keyof Catalog>) => `/organizations/${user.organization}/cuits/${cuit}/${type}`
const getConfig = ({ user }: CatalogRequest<keyof Catalog>) => ({ headers: { Authorization: user.token } })

export async function getCatalog<T extends keyof Catalog>(request: CatalogRequest<T>) {
    const response = await api.get<Catalog[T][]>(getUrl(request), getConfig(request))
    return response.data
}

// Sin id se agrega uno nuevo
export async function saveCatalogItem<T extends keyof Catalog>({ id, data, ...request }: CatalogRequest<T> & { id?: string, data: Omit<Catalog[T], 'id'> }) {
    const response = id
        ? await api.put<Catalog[T]>(`${getUrl(request)}/${id}`, data, getConfig(request))
        : await api.post<Catalog[T]>(getUrl(request), data, getConfig(request))
    return response.data
}

export async function removeCatalogItem<T extends keyof Catalog>({ id, ...request }: CatalogRequest<T> & { id: string }) {
    await api.delete(`${getUrl(request)}/${id}`, getConfig(request))
}

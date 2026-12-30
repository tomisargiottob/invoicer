import { createApi } from "./api";
import { CuitAccount, CuitAccountInput } from "../store/CuitSlice";
import { User } from "../store/UserSlice";

const api = createApi();

api.interceptors.response.use((response) => {
    return response
}, async (error) => {
    let data = error?.response?.data
    // Al pedir un archivo, el error también llega como archivo
    if (data instanceof Blob) data = await data.text().then(JSON.parse).catch(() => undefined)
    throw new Error(data?.message || 'Error desconocido, vuelva a intentarlo')
})

export async function createCuit({user, cuit}: {user:User, cuit: CuitAccountInput}) {
    const response = await api.post(`/organizations/${user.organization}/cuits`, cuit, {headers: {Authorization: user.token}});
    return response.data
}

// El CUIT no se puede cambiar: el servidor lo ignora
export async function updateCuit({user, id, cuit}: {user:User, id: string, cuit: CuitAccountInput}) {
    const response = await api.put<CuitAccount>(`/organizations/${user.organization}/cuits/${id}`, cuit, {headers: {Authorization: user.token}});
    return response.data
}

export async function removeCuit({user, id}: {user:User, id: string}) {
    const response = await api.delete(`/organizations/${user.organization}/cuits/${id}`, {headers: {Authorization: user.token}});
    return response.data
}

export async function getUserCuits({user}: {user:User}) {
    const response = await api.get(`/organizations/${user.organization}/cuits`,{headers: {Authorization: user.token}});
    return response.data
}

export async function getUserCuit({user, id}: {user:User, id: string}) {
    const response = await api.get(`/organizations/${user.organization}/cuits/${id}`,{headers: {Authorization: user.token}});
    return response.data
}

export type PurchaseVatSource = 'ARCA' | 'MANUAL'

export interface PurchaseVat {
    amount: number,
    source: PurchaseVatSource,
    updatedAt: string,
    // Falso si se cargaron antes de que terminara el mes
    complete: boolean,
}

export interface VatReturn {
    // yyyy-MM
    period: string,
    // Nulo si todavía no se cargaron los vencimientos de ese período
    dueDate: string | null,
    // Débito fiscal de lo emitido con Facturama
    sales: number,
    purchases: PurchaseVat | null,
}

// El estado de un CUIT en la visión global
export interface CuitOverview extends CuitAccount {
    // Lo facturado en los últimos 12 meses
    billed: number,
    // El período de IVA que hay que presentar. Los monotributistas no tienen
    vatReturn: VatReturn | null,
    // De cualquier fecha
    pendingInvoices: number,
    // Del mes en curso
    rejectedInvoices: number,
    // Facturas recurrentes que esperan la aprobación del usuario
    invoicesToApprove: number,
    // Solo para los que tienen certificado propio
    certificateExpiresAt: string | null,
    delegationPending: boolean,
}

export async function getOverview({user}: {user:User}) {
    const response = await api.get<CuitOverview[]>(`/organizations/${user.organization}/overview`,{headers: {Authorization: user.token}});
    return response.data
}

// El IVA de las compras de un mes. Reemplaza lo que estaba cargado
export async function updatePurchaseVat({user, id, period, amount, source}: {user:User, id: string, period: string, amount: number, source: PurchaseVatSource}) {
    const response = await api.put<PurchaseVat>(`/organizations/${user.organization}/cuits/${id}/purchaseVat/${period}`, {amount, source}, {headers: {Authorization: user.token}});
    return response.data
}

// Porcentajes del tope de la categoría en los que se avisa. Con una lista vacía se desactivan
export async function updateMonotributoAlerts({user, id, alerts}: {user:User, id: string, alerts: number[]}) {
    const response = await api.put<CuitAccount>(`/organizations/${user.organization}/cuits/${id}/monotributoAlerts`, {monotributoAlerts: alerts}, {headers: {Authorization: user.token}});
    return response.data
}

// Pide pasar un CUIT con certificado propio a la delegación. Lo sigue usando hasta que la aprobemos
export async function requestDelegation({user, id}: {user:User, id: string}) {
    const response = await api.post<CuitAccount>(`/organizations/${user.organization}/cuits/${id}/delegation`, {}, {headers: {Authorization: user.token}});
    return response.data
}

// Todo es opcional. El logo es una imagen JPEG en base64, ver utils/logo.ts
export interface InvoiceDesign {
    logo: string,
    tradeName: string,
    phone: string,
    email: string,
    website: string,
    grossIncome: string,
    footerNote: string,
}

export async function getInvoiceDesign({user, id}: {user:User, id: string}) {
    const response = await api.get<Partial<InvoiceDesign>>(`/organizations/${user.organization}/cuits/${id}/invoiceDesign`,{headers: {Authorization: user.token}});
    return response.data
}

export async function updateInvoiceDesign({user, id, design}: {user:User, id: string, design: InvoiceDesign}) {
    const response = await api.put<InvoiceDesign>(`/organizations/${user.organization}/cuits/${id}/invoiceDesign`, design, {headers: {Authorization: user.token}});
    return response.data
}

// Un comprobante de ejemplo en PDF, con el diseño sin guardar
export async function previewInvoiceDesign({user, id, design}: {user:User, id: string, design: InvoiceDesign}) {
    const response = await api.post<Blob>(`/organizations/${user.organization}/cuits/${id}/invoiceDesign/preview`, design, {headers: {Authorization: user.token}, responseType: 'blob'});
    return response.data
}

export async function activateUserAccount({user, id}: {user:User, id: string}) {
    const response = await api.get(`/organizations/${user.organization}/cuits/${id}/login`,{headers: {Authorization: user.token}});
    return response.data
}


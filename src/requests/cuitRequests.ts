import axios from "axios";
import { CuitAccount, CuitAccountInput } from "../store/CuitSlice";
import { User } from "../store/UserSlice";
import { MonotributoCategory } from "../class/Profile/types/MonotributoCategories";

const api = axios.create({
    baseURL: import.meta.env.VITE_SERVER_URL || "http://localhost:5000/api",
});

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

// Con null se borra la categoría
export async function updateMonotributoCategory({user, id, category}: {user:User, id: string, category: MonotributoCategory | null}) {
    const response = await api.put<CuitAccount>(`/organizations/${user.organization}/cuits/${id}/monotributoCategory`, {monotributoCategory: category}, {headers: {Authorization: user.token}});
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


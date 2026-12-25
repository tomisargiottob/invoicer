import axios from "axios";
import Invoice from "../class/Invoice/Invoice";
import { User } from "../store/UserSlice";
import { watchPaymentRequired } from "./paymentRequired";

const api = axios.create({
    baseURL: import.meta.env.VITE_SERVER_URL || "http://localhost:5000/api",
});
watchPaymentRequired(api)

export async function getNextInvoiceNumber({user, cuit, invoiceType}: {user:User, cuit: string, invoiceType: string}) {
    const response = await api.get(`/organizations/${user.organization}/cuits/${cuit}/invoiceNumber`, {headers: {Authorization: user.token}, params: {invoiceType}})
    return response.data
}

export async function createInvoice({user, cuit, invoice}: {user:User, cuit: string, invoice: Invoice}) {
    const invoiceCopy = {...invoice}
    delete invoiceCopy._id
    const response = await api.post<{message: string, mailError?: string}>(`/organizations/${user.organization}/cuits/${cuit}/invoices`,{invoiceData:invoiceCopy}, {headers: {Authorization: user.token}})
    return response.data
}

export async function getInvoicePdf({user, cuit, invoiceId}: {user:User, cuit: string, invoiceId: string}) {
    const response = await api.get<Blob>(`/organizations/${user.organization}/cuits/${cuit}/invoices/${invoiceId}/pdf`, {headers: {Authorization: user.token}, responseType: 'blob'})
    return response.data
}

export async function sendInvoiceEmail({user, cuit, invoiceId, to}: {user:User, cuit: string, invoiceId: string, to: string}) {
    const response = await api.post<{mailTo: string, mailSentAt: string}>(`/organizations/${user.organization}/cuits/${cuit}/invoices/${invoiceId}/email`, {to}, {headers: {Authorization: user.token}})
    return response.data
}

export async function getInvoices({user, cuit, skip, filter}: {user:User, cuit: string, skip?: number, filter?: string}) {
    const response = await api.get(`/organizations/${user.organization}/cuits/${cuit}/invoices`, {headers: {Authorization: user.token}, params: {skip, filter}})
    return response.data
}


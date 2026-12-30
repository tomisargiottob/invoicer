import { createApi } from "./api";
import Invoice from "../class/Invoice/Invoice";
import { InvoiceOrigin } from "../class/Invoice/types/InvoiceOrigins";
import StatusTypes from "../class/Invoice/types/StatusTypes";
import { User } from "../store/UserSlice";
import { watchPaymentRequired } from "./paymentRequired";

const api = createApi();
watchPaymentRequired(api)

export async function getNextInvoiceNumber({user, cuit, invoiceType}: {user:User, cuit: string, invoiceType: string}) {
    const response = await api.get(`/organizations/${user.organization}/cuits/${cuit}/invoiceNumber`, {headers: {Authorization: user.token}, params: {invoiceType}})
    return response.data
}

// Con saveToCatalog, si AFIP la aprueba se guardan el cliente y los productos que todavía no estaban.
// customerId es el cliente que se eligió de la lista: se le completan los datos que le faltaban
export async function createInvoice({user, cuit, invoice, saveToCatalog, customerId}: {user:User, cuit: string, invoice: Invoice, saveToCatalog?: boolean, customerId?: string}) {
    const invoiceCopy = {...invoice}
    delete invoiceCopy._id
    const response = await api.post<{message: string, mailError?: string}>(`/organizations/${user.organization}/cuits/${cuit}/invoices`,{invoiceData:invoiceCopy, saveToCatalog, customerId}, {headers: {Authorization: user.token}})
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

// Le pregunta a AFIP si emitió una factura pendiente. Devuelve cómo quedó, con el CAE o el motivo del rechazo
export async function verifyInvoice({user, cuit, invoiceId}: {user:User, cuit: string, invoiceId: string}) {
    const response = await api.post<Pick<Invoice, 'status' | 'cae' | 'caeExpirationDate' | 'reason'>>(`/organizations/${user.organization}/cuits/${cuit}/invoices/${invoiceId}/verification`, {}, {headers: {Authorization: user.token}})
    return response.data
}

export async function getInvoices({user, cuit, skip, filter, status, origin}: {user:User, cuit: string, skip?: number, filter?: string, status?: StatusTypes | '', origin?: InvoiceOrigin | ''}) {
    const response = await api.get(`/organizations/${user.organization}/cuits/${cuit}/invoices`, {headers: {Authorization: user.token}, params: {skip, filter, status: status || undefined, origin: origin || undefined}})
    return response.data
}


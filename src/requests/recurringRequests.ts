import { createApi } from "./api";
import { InvoiceItem } from "../class/Invoice/interface/IInvoice";
import InvoiceTypes from "../class/Invoice/types/InvoiceTypes";
import { Schedule } from "../layouts/RecurringInvoices/schedule";
import { User } from "../store/UserSlice";
import { InvoiceBatch } from "./batchRequests";
import { watchPaymentRequired } from "./paymentRequired";

const api = createApi();
watchPaymentRequired(api)

// Lo que tienen en común la recurrente y la factura de una fecha
export interface RecurringInvoiceData {
    customer: string
    invoiceType: InvoiceTypes
    // Con product, se usa el precio que tenga ese producto en cada fecha
    items: InvoiceItem[]
    // Vacíos si no tiene
    mailTo?: string
    footerNote?: string
    mailMessage?: string
}

export interface RecurringInvoice extends RecurringInvoiceData {
    id: string
    customerName: string
    schedule: Schedule
    nextDate: string
    // Se emite sola. Si no, queda para aprobar
    automatic: boolean
    active: boolean
}

export type RecurringInvoiceInput = RecurringInvoiceData & Pick<RecurringInvoice, 'schedule' | 'automatic'> & { startDate: string }

// La factura de una fecha que todavía no terminó de emitirse
export interface RecurringInvoiceRun extends RecurringInvoiceData {
    id: string
    recurringInvoice: string
    customerName: string
    scheduledFor: string
    // UNCONFIRMED: no sabemos si AFIP la emitió, hay que verificarla desde la factura
    status: 'TO_APPROVE' | 'QUEUED' | 'ISSUING' | 'UNCONFIRMED'
    // Por qué falta emitirla
    reason?: string
}

interface CuitRequest {
    user: User
    cuit: string
}

const getUrl = ({ user, cuit }: CuitRequest) => `/organizations/${user.organization}/cuits/${cuit}`
const getConfig = ({ user }: CuitRequest) => ({ headers: { Authorization: user.token } })

export async function getRecurringInvoices(request: CuitRequest) {
    const response = await api.get<{ recurringInvoices: RecurringInvoice[], runs: RecurringInvoiceRun[] }>(`${getUrl(request)}/recurringInvoices`, getConfig(request))
    return response.data
}

// Sin id se agrega una nueva
export async function saveRecurringInvoice({ id, data, ...request }: CuitRequest & { id?: string, data: RecurringInvoiceInput }) {
    if (id) await api.put(`${getUrl(request)}/recurringInvoices/${id}`, data, getConfig(request))
    else await api.post(`${getUrl(request)}/recurringInvoices`, data, getConfig(request))
}

export async function setRecurringInvoiceActive({ id, active, ...request }: CuitRequest & { id: string, active: boolean }) {
    await api.patch(`${getUrl(request)}/recurringInvoices/${id}`, { active }, getConfig(request))
}

export async function removeRecurringInvoice({ id, ...request }: CuitRequest & { id: string }) {
    await api.delete(`${getUrl(request)}/recurringInvoices/${id}`, getConfig(request))
}

// Cambia solo la factura de esa fecha
export async function updateRecurringRun({ id, data, ...request }: CuitRequest & { id: string, data: RecurringInvoiceData }) {
    await api.put(`${getUrl(request)}/recurringInvoiceRuns/${id}`, data, getConfig(request))
}

export async function discardRecurringRun({ id, ...request }: CuitRequest & { id: string }) {
    await api.post(`${getUrl(request)}/recurringInvoiceRuns/${id}/dismissal`, {}, getConfig(request))
}

// Se emiten en segundo plano: devuelve la carga para seguir el avance
export async function approveRecurringRuns({ ids, ...request }: CuitRequest & { ids: string[] }) {
    const response = await api.post<{ batch: InvoiceBatch }>(`${getUrl(request)}/recurringInvoiceRuns/approval`, { ids }, getConfig(request))
    return response.data.batch
}

import { createApi } from "./api";
import { ParsedInvoice } from "../layouts/ImportInvoices/parseInvoiceRows";
import { Sale } from "./salesRequests";
import { User } from "../store/UserSlice";
import { watchPaymentRequired } from "./paymentRequired";

const api = createApi();
watchPaymentRequired(api)

// Muchas facturas que el backend emite de a una, aunque se cierre la página
export interface InvoiceBatch {
    id: string
    source: 'SPREADSHEET' | 'SALES' | 'RECURRING'
    status: 'QUEUED' | 'RUNNING' | 'FINISHED' | 'STOPPED'
    active: boolean
    stopRequested: boolean
    // AFIP no respondió por una factura y estamos esperando para preguntarle si la emitió
    verifying: boolean
    total: number
    issued: number
    failed: number
    skipped: number
    failures: { label: string, reason?: string }[]
    // Las que no se llegaron a emitir: "Fila 5"
    skippedLabels: string[]
    // Por qué no se pudo seguir
    error?: string
}

interface CuitRequest {
    user: User
    cuit: string
}

type BatchRequest = CuitRequest & { batchId: string }

const getUrl = ({ user, cuit }: CuitRequest) => `/organizations/${user.organization}/cuits/${cuit}/invoiceBatches`
const getConfig = ({ user }: CuitRequest) => ({ headers: { Authorization: user.token } })

export async function createSpreadsheetBatch({ invoices, saveToCatalog, ...request }: CuitRequest & { invoices: ParsedInvoice[], saveToCatalog: boolean }): Promise<InvoiceBatch> {
    const response = await api.post(getUrl(request), { source: 'SPREADSHEET', invoices, saveToCatalog }, getConfig(request))
    return response.data.batch
}

export async function createSalesBatch({ sales, ...request }: CuitRequest & { sales: Sale[] }): Promise<InvoiceBatch> {
    const keys = sales.map(({ channel, accountId, orderId, number }) => ({ channel, accountId, orderId, number }))
    const response = await api.post(getUrl(request), { source: 'SALES', sales: keys }, getConfig(request))
    return response.data.batch
}

// La que está en curso o la última que terminó, hasta que el usuario cierra el resumen
export async function getCurrentBatch(request: CuitRequest): Promise<InvoiceBatch | null> {
    const response = await api.get(`${getUrl(request)}/current`, getConfig(request))
    return response.data.batch
}

export async function stopBatch({ batchId, ...request }: BatchRequest): Promise<InvoiceBatch | null> {
    const response = await api.post(`${getUrl(request)}/${batchId}/stop`, {}, getConfig(request))
    return response.data.batch
}

export async function dismissBatch({ batchId, ...request }: BatchRequest) {
    await api.post(`${getUrl(request)}/${batchId}/dismissal`, {}, getConfig(request))
}

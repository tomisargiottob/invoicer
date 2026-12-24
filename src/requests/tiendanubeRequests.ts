import axios from "axios";
import Invoice from "../class/Invoice/Invoice";
import { IInvoiceV2, TiendanubeOrder } from "../class/Invoice/interface/IInvoice";
import { User } from "../store/UserSlice";

const api = axios.create({
    baseURL: import.meta.env.VITE_SERVER_URL || "http://localhost:5000/api",
});

export type SaleStatus = 'NOT_INVOICED' | 'INVOICED' | 'REJECTED' | 'PENDING' | 'OTHER_CUIT'

// Lo que el backend pudo completar de la factura con los datos de la venta
export type InvoiceDraft = Pick<IInvoiceV2, 'invoiceType' | 'destinatary' | 'destinataryDocumentType' | 'destinataryDocument' | 'destinataryVatCondition' | 'items'> & {
    tiendanubeOrder: TiendanubeOrder
}

export interface Store {
    storeId: string
    name: string
}

export interface Sale {
    storeId: string
    storeName: string
    orderId: string
    number: number
    date: string
    customer: string
    total: number
    currency: string
    status: SaleStatus
    refunded: boolean
    missing: string[]
    invoiceData: Omit<InvoiceDraft, 'tiendanubeOrder'>
    invoice?: Invoice
}

export interface SalesResponse {
    stores: Store[]
    sales: Sale[]
    errors: string[]
}

interface CuitRequest {
    user: User
    cuit: string
}

const getUrl = ({ user, cuit }: CuitRequest) => `/organizations/${user.organization}/cuits/${cuit}`
const getConfig = ({ user }: CuitRequest) => ({ headers: { Authorization: user.token } })

export async function getAuthorizationUrl(request: CuitRequest): Promise<string> {
    const response = await api.get(`${getUrl(request)}/tiendanube/authorization`, getConfig(request))
    return response.data.url
}

export async function connectStore({ code, state, ...request }: CuitRequest & { code: string, state?: string }) {
    await api.post(`${getUrl(request)}/tiendanube/stores`, { code, state }, getConfig(request))
}

export async function disconnectStore({ storeId, ...request }: CuitRequest & { storeId: string }) {
    await api.delete(`${getUrl(request)}/tiendanube/stores/${storeId}`, getConfig(request))
}

export async function getSales({ days, ...request }: CuitRequest & { days: number }): Promise<SalesResponse> {
    const response = await api.get(`${getUrl(request)}/tiendanube/sales`, { ...getConfig(request), params: { days } })
    return response.data
}

export async function invoiceSale({ sale, ...request }: CuitRequest & { sale: Sale }) {
    await api.post(`${getUrl(request)}/tiendanube/sales/${sale.storeId}/${sale.orderId}/invoice`, {}, getConfig(request))
}

export async function verifyInvoice({ invoiceId, ...request }: CuitRequest & { invoiceId: string }) {
    await api.post(`${getUrl(request)}/invoices/${invoiceId}/verification`, {}, getConfig(request))
}

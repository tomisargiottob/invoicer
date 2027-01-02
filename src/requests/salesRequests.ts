import { createApi } from "./api";
import Invoice from "../class/Invoice/Invoice";
import { IInvoiceV2, SaleOrder } from "../class/Invoice/interface/IInvoice";
import { SalesChannel } from "../class/Invoice/types/SalesChannels";
import { User } from "../store/UserSlice";

const api = createApi();

export type SaleStatus = 'NOT_INVOICED' | 'INVOICED' | 'REJECTED' | 'PENDING' | 'OTHER_CUIT'

// Los datos con los que se abre una factura nueva. Los de una venta, los que pudo completar el backend
export type InvoiceDraft = Pick<IInvoiceV2, 'destinatary' | 'destinataryDocumentType' | 'destinataryDocument' | 'destinataryVatCondition' | 'items'> & {
    invoiceType?: IInvoiceV2['invoiceType']
    // Falta si no sale de una venta, sino de duplicar una factura
    saleOrder?: SaleOrder
}

export interface SalesAccount {
    channel: SalesChannel
    accountId: string
    name: string
    // Solo en Mercado Pago
    includeTransfers?: boolean
}

export interface Integration {
    channel: SalesChannel
    available: boolean
    accounts: SalesAccount[]
}

type SaleKey = Pick<SaleOrder, 'channel' | 'accountId' | 'orderId'>

// Mercado Libre lista las ventas sin estos datos: se piden aparte para las que están a la vista
interface SaleDetail {
    customer?: string
    total?: number
    missing?: string[]
    invoiceData?: Omit<InvoiceDraft, 'saleOrder' | 'invoiceType'> & Pick<IInvoiceV2, 'invoiceType'>
    paymentIds?: string[]
}

export type SaleDraft = SaleKey & SaleDetail & { error?: string }

export interface Sale extends SaleKey, SaleDetail {
    accountName: string
    number: number
    date: string
    customer: string
    total: number
    currency: string
    status: SaleStatus
    refunded: boolean
    // Por qué hay que confirmar que es una venta. No se elige junto con las demás
    review?: string
    invoice?: Invoice
    // Por qué no se pudieron obtener los datos de la factura
    error?: string
}

export interface SalesResponse {
    accounts: SalesAccount[]
    sales: Sale[]
    errors: string[]
}

interface CuitRequest {
    user: User
    cuit: string
}

type ChannelRequest = CuitRequest & { channel: SalesChannel }

const getUrl = ({ user, cuit }: CuitRequest) => `/organizations/${user.organization}/cuits/${cuit}`
const getChannelUrl = ({ channel, ...request }: ChannelRequest) => `${getUrl(request)}/integrations/${channel}`
const getConfig = ({ user }: CuitRequest) => ({ headers: { Authorization: user.token } })

export async function getIntegrations(request: CuitRequest): Promise<Integration[]> {
    const response = await api.get(`${getUrl(request)}/integrations`, getConfig(request))
    return response.data.channels
}

export async function getAuthorizationUrl(request: ChannelRequest): Promise<string> {
    const response = await api.get(`${getChannelUrl(request)}/authorization`, getConfig(request))
    return response.data.url
}

export async function connectAccount({ code, state, ...request }: ChannelRequest & { code: string, state?: string }) {
    await api.post(`${getChannelUrl(request)}/accounts`, { code, state }, getConfig(request))
}

export async function updateAccount({ accountId, includeTransfers, ...request }: ChannelRequest & { accountId: string, includeTransfers: boolean }) {
    await api.patch(`${getChannelUrl(request)}/accounts/${accountId}`, { includeTransfers }, getConfig(request))
}

export async function disconnectAccount({ accountId, ...request }: ChannelRequest & { accountId: string }) {
    await api.delete(`${getChannelUrl(request)}/accounts/${accountId}`, getConfig(request))
}

export async function getSales({ days, ...request }: CuitRequest & { days: number }): Promise<SalesResponse> {
    const response = await api.get(`${getUrl(request)}/sales`, { ...getConfig(request), params: { days } })
    return response.data
}

export async function getDrafts({ sales, ...request }: CuitRequest & { sales: SaleKey[] }): Promise<SaleDraft[]> {
    const keys = sales.map(({ channel, accountId, orderId }) => ({ channel, accountId, orderId }))
    const response = await api.post(`${getUrl(request)}/sales/drafts`, { sales: keys }, getConfig(request))
    return response.data.drafts
}

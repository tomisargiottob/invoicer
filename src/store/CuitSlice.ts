import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import Invoice from "../class/Invoice/Invoice";
import { InvoiceOrigin } from "../class/Invoice/types/InvoiceOrigins";
import StatusTypes from "../class/Invoice/types/StatusTypes";
import { RegisterTypes } from "../class/Profile/types/RegisterTypes";
import { MonotributoCategory } from "../class/Profile/types/MonotributoCategories";

export interface CuitAccountInput {
    id?: string;
    fullname: string;
    address: string;
    cuit: string,
    registerType: RegisterTypes,
    // Solo para monotributistas, y opcional
    monotributoCategory?: MonotributoCategory | null,
    salePoint: string,
    initAct: string,
    vat: number,
    staticVat: boolean,
    // WhatsApp del cliente, opcional. Con null se borra
    phone?: string | null,
}

export interface CuitAccount extends CuitAccountInput {
    id: string;
    // Porcentajes del tope de la categoría en los que se avisa, de menor a mayor. Sin ninguno, no se avisa
    monotributoAlerts?: number[];
    // Factura con el certificado de Facturama. Los que no, tienen uno propio
    delegated?: boolean;
    // Tiene certificado propio y pidió pasarse a la delegación. Lo sigue usando hasta que la aprobemos
    delegationRequestedAt?: string;
    // Por qué no se pudo conectar con ARCA
    connectionError: string;
    token: string;
    invoices: Invoice[];
    balances: BalanceData[];
    tokenExpires: string;
    sign: string;
    totalInvoices: number;
    invoicesPage: number;
    invoicesFilter: string;
    // Vacío, las de cualquier estado
    invoicesStatus: StatusTypes | '';
    // Vacío, las de cualquier origen
    invoicesOrigin: InvoiceOrigin | '';
    currentInvoice?: string;
    vat: number,
    staticVat: boolean,
}

interface BalanceData {
    amount: number,
    date: Date
}

const initialState: CuitAccount = {
    id: '',
    fullname: '',
    cuit: '',
    registerType: RegisterTypes.MONOTRIBUTO,
    initAct: '',
    salePoint: '',
    address: '',
    balances: [],
    delegated: false,
    connectionError: '',
    token: '',
    tokenExpires: '',
    invoices: [],
    sign: '',
    totalInvoices: 0,
    invoicesPage: 1,
    invoicesFilter: '',
    invoicesStatus: '',
    invoicesOrigin: '',
    currentInvoice: undefined,
    staticVat: false,
    vat: 0,

}

export const CuitSlice = createSlice({
    name: 'cuit',
    initialState,
    reducers: {
        setActiveCuitAccount: (state, action: PayloadAction<({cuit: CuitAccount})>) => {
            state.id = action.payload.cuit.id!;
            state.fullname = action.payload.cuit.fullname
            state.address = action.payload.cuit.address
            state.phone = action.payload.cuit.phone
            state.registerType = action.payload.cuit.registerType
            state.monotributoCategory = action.payload.cuit.monotributoCategory
            state.monotributoAlerts = action.payload.cuit.monotributoAlerts
            state.cuit = action.payload.cuit.cuit
            state.initAct = action.payload.cuit.initAct
            state.salePoint = action.payload.cuit.salePoint
            state.vat = action.payload.cuit.vat
            state.staticVat = action.payload.cuit.staticVat
            state.delegated = action.payload.cuit.delegated
            state.delegationRequestedAt = action.payload.cuit.delegationRequestedAt
        },
        // Sin página ni filtros, las facturas son la primera página completa
        setCuitInvoices: (state, action: PayloadAction<({invoices: Invoice[], totalInvoices: number, page?: number, filter?: string, status?: StatusTypes | '', origin?: InvoiceOrigin | ''})>) => {
            state.invoices = action.payload.invoices
            state.totalInvoices = action.payload.totalInvoices
            state.invoicesPage = action.payload.page ?? initialState.invoicesPage
            state.invoicesFilter = action.payload.filter ?? initialState.invoicesFilter
            state.invoicesStatus = action.payload.status ?? initialState.invoicesStatus
            state.invoicesOrigin = action.payload.origin ?? initialState.invoicesOrigin
        },
        // Descarta las facturas que ya no corresponden: hay que volver a pedirlas
        setInvoicesFilters: (state, action: PayloadAction<({status: StatusTypes | '', origin: InvoiceOrigin | '', filter: string})>) => {
            state.invoices = initialState.invoices
            state.totalInvoices = initialState.totalInvoices
            state.invoicesPage = initialState.invoicesPage
            state.invoicesFilter = action.payload.filter
            state.invoicesStatus = action.payload.status
            state.invoicesOrigin = action.payload.origin
        },
        addPendingInvoices: (state,action: PayloadAction<({invoices: Invoice[]})>) => {
            state.invoices = state.invoices.concat(action.payload.invoices)
        },
        // Lo que respondió AFIP sobre una factura pendiente
        setInvoiceVerification: (state, action: PayloadAction<({id: string} & Pick<Invoice, 'status' | 'cae' | 'caeExpirationDate' | 'reason'>)>) => {
            const {id, ...verification} = action.payload
            const verifiedInvoice = state.invoices.find((invoice) => invoice._id === id)
            if(verifiedInvoice) Object.assign(verifiedInvoice, verification)
        },
        setInvoiceDelivery: (state, action: PayloadAction<({id: string, mailTo: string, mailSentAt: string})>) => {
            const sentInvoice = state.invoices.find((invoice) => invoice._id === action.payload.id)
            if(sentInvoice) {
                sentInvoice.mailTo = action.payload.mailTo
                sentInvoice.mailSentAt = action.payload.mailSentAt
            }
        },
        setCuitCredentials: (state, action: PayloadAction<({sign: string, token: string, tokenExpires: string})>) => {
            state.token = action.payload.token
            state.sign = action.payload.sign
            state.tokenExpires = action.payload.tokenExpires
            // Mientras se vuelve a comprobar, el motivo sigue a la vista
            if(action.payload.tokenExpires) state.connectionError = initialState.connectionError
        },
        setCuitConnectionError: (state, action: PayloadAction<{error: string}>) => {
            state.connectionError = action.payload.error
        },
        setCuitBalances: (state, action: PayloadAction<{balances: { date: Date, amount: number }[]}>) => {
            state.balances = action.payload.balances
        },
        unsetCuitAccount:(state) => {
            state.id = initialState.id!;
            state.fullname = initialState.fullname
            state.address = initialState.address
            state.phone = initialState.phone
            state.registerType = initialState.registerType
            state.monotributoCategory = initialState.monotributoCategory
            state.monotributoAlerts = initialState.monotributoAlerts
            state.cuit = initialState.cuit
            state.initAct = initialState.initAct
            state.invoices = initialState.invoices
            state.invoicesPage = initialState.invoicesPage
            state.invoicesFilter = initialState.invoicesFilter
            state.invoicesStatus = initialState.invoicesStatus
            state.invoicesOrigin = initialState.invoicesOrigin
            state.token = initialState.token
            state.sign = initialState.sign
            state.tokenExpires = initialState.tokenExpires
            state.salePoint = initialState.salePoint
            state.balances = initialState.balances
            state.vat = initialState.vat,
            state.staticVat = initialState.staticVat
            state.delegated = initialState.delegated
            state.delegationRequestedAt = initialState.delegationRequestedAt
            state.connectionError = initialState.connectionError
        },
        setCurrentInvoice: (state, action: PayloadAction<{invoiceNumber?: string}>) => {
            state.currentInvoice = action.payload.invoiceNumber
        },
    }
})

export default CuitSlice.reducer
export const { setActiveCuitAccount, setCuitCredentials, setCuitConnectionError, setCuitInvoices, setInvoicesFilters, setInvoiceVerification, unsetCuitAccount, setCuitBalances, addPendingInvoices, setInvoiceDelivery, setCurrentInvoice  }= CuitSlice.actions
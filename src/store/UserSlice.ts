import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { CuitAccount } from "./CuitSlice";
import { Pricing } from "../utils/pricing";

export interface User {
    id: string;
    name: string;
    cuitAccounts: CuitAccount[];
    organization: string,
    role: string,
    token: string,
    email: string,
    maxCuits: number,
    paymentRequired: boolean,
    // Tiene una suscripción autorizada en Mercado Pago. En la prueba gratis puede no tenerla
    hasSubscription: boolean,
    // Correo de Mercado Pago con el que se suscribió, si ya lo hizo
    payerEmail: string,
    // Falta en la cuenta de ejemplo
    pricing?: Pricing
}

export interface UserCuitAccount {
    id: string,
    fullname: string,
    cuit: string
}
  
const initialState: User = {
    id: '',
    name: '',
    organization: '',
    role: '',
    token: '',
    cuitAccounts: [],
    email: '',
    maxCuits: 0,
    paymentRequired: false,
    hasSubscription: false,
    payerEmail: '',
    pricing: undefined,
}

export const UserSlice = createSlice({
    name: 'user',
    initialState,
    reducers: {
        setUser: (state, action: PayloadAction<({user: User})>) => {
            state.id = action.payload.user.id;
            state.name = action.payload.user.name
            state.organization = action.payload.user.organization
            state.role = action.payload.user.role
            state.token = action.payload.user.token
            state.email = action.payload.user.email
            state.maxCuits = action.payload.user.maxCuits
            state.paymentRequired = action.payload.user.paymentRequired
            state.hasSubscription = action.payload.user.hasSubscription
            state.payerEmail = action.payload.user.payerEmail
            state.pricing = action.payload.user.pricing
        },
        // El backend rechazó una factura por falta de pago: PrivateRoute lleva al perfil
        setPaymentRequired: (state) => {
            state.paymentRequired = true
            state.hasSubscription = false
        },
        setUserCuitAccounts:(state, action: PayloadAction<({cuitAccounts: CuitAccount[]})>) => {
            state.cuitAccounts = action.payload.cuitAccounts
        },
        unsetUser: (state) => {
            state.id = initialState.id;
            state.name = initialState.name
            state.organization = initialState.organization
            state.role = initialState.role
            state.token = initialState.token
            state.email = initialState.email
            state.maxCuits = initialState.maxCuits
            state.paymentRequired = initialState.paymentRequired
            state.hasSubscription = initialState.hasSubscription
            state.payerEmail = initialState.payerEmail
            state.pricing = initialState.pricing
            state.cuitAccounts = initialState.cuitAccounts
        }
    }
})

export default UserSlice.reducer
export const { setUser, setPaymentRequired, setUserCuitAccounts, unsetUser } = UserSlice.actions
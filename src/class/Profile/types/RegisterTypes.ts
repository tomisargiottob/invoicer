import InvoiceTypes from "../../Invoice/types/InvoiceTypes";
import { MonotributoCategory } from "./MonotributoCategories";

export enum RegisterTypes {
    MONOTRIBUTO = 'MONOTRIBUTO',
    RESPONSABLE_INSCRIPTO = 'RESPONSABLE_INSCRIPTO'
}

export const defaultInvoiceType = {
    MONOTRIBUTO: InvoiceTypes.C,
    RESPONSABLE_INSCRIPTO: InvoiceTypes.A
}

// Los comprobantes que emite cada condición
export const invoiceTypesByRegister = {
    MONOTRIBUTO: [InvoiceTypes.C, InvoiceTypes.NOTA_CREDITO_C],
    RESPONSABLE_INSCRIPTO: [InvoiceTypes.A, InvoiceTypes.B, InvoiceTypes.NOTA_CREDITO_A, InvoiceTypes.NOTA_CREDITO_B]
}

export const getRegisterLabel = ({ registerType, monotributoCategory }: { registerType: RegisterTypes, monotributoCategory?: MonotributoCategory | null }) => {
    if (registerType === RegisterTypes.RESPONSABLE_INSCRIPTO) return 'Responsable inscripto'
    return monotributoCategory ? `Monotributo · Categoría ${monotributoCategory}` : 'Monotributo'
}

export const registerTypesLabels = {
    MONOTRIBUTO: 'MONOTRIBUTISTA',
    RESPONSABLE_INSCRIPTO: 'RESPONSABLE INSCRIPTO'
}

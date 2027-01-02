import { InvoiceOrigin, invoiceOriginNames, invoiceOrigins } from '../../class/Invoice/types/InvoiceOrigins';
import { InvoicePeriod, invoicePeriodNames, invoicePeriods } from '../../class/Invoice/types/InvoicePeriods';
import InvoiceTypes, { invoiceTypeLabel } from '../../class/Invoice/types/InvoiceTypes';
import StatusTypes from '../../class/Invoice/types/StatusTypes';
import { invoiceTypesByRegister, RegisterTypes } from '../../class/Profile/types/RegisterTypes';

export const statusFilters: { value: StatusTypes | ''; label: string }[] = [
    { value: '', label: 'Estado: todos' },
    { value: StatusTypes.PENDING, label: 'Pendientes' },
    { value: StatusTypes.PROCESSED, label: 'Procesadas' },
    { value: StatusTypes.REJECTED, label: 'Rechazadas' },
];

export const originFilters: { value: InvoiceOrigin | ''; label: string }[] = [
    { value: '', label: 'Origen: todos' },
    ...invoiceOrigins.map((value) => ({ value, label: invoiceOriginNames[value] })),
];

export const periodFilters: { value: InvoicePeriod | ''; label: string }[] = [
    { value: '', label: 'Fecha: todas' },
    ...invoicePeriods.map((value) => ({ value, label: invoicePeriodNames[value] })),
];

export const getTypeFilters = (registerType: RegisterTypes): { value: InvoiceTypes | ''; label: string }[] => [
    { value: '', label: 'Tipo: todos' },
    ...invoiceTypesByRegister[registerType].map((value) => ({ value, label: invoiceTypeLabel(value) })),
];

interface Header {
    accessor: string;
    title: string;
    width?: string;
    textAlign?: 'left' | 'right';
}

const headers: Header[] = [
    { accessor: 'fullNumber', title: 'N°' },
    { accessor: 'date', title: 'FECHA' },
    { accessor: 'destinatary', title: 'DESTINATARIO', width: '22%' },
    { accessor: 'description', title: 'DESCRIPCIÓN', width: '22%' },
    { accessor: 'invoiceType', title: 'TIPO' },
    { accessor: 'originName', title: 'ORIGEN' },
    { accessor: 'status', title: 'ESTADO' },
    { accessor: 'amount', title: 'MONTO', textAlign: 'right' },
    { accessor: 'actions', title: '', width: '1%' },
];

// En el celular, el número y la fecha van debajo del destinatario, y las acciones debajo del monto
const mobileHeaders: Header[] = [
    { accessor: 'mobileDestinatary', title: 'DESTINATARIO' },
    { accessor: 'mobileAmount', title: 'MONTO', textAlign: 'right' },
];

const MOBILE_WIDTH = 800;
const WIDE_WIDTH = 1180;

export const getHeaders = (width: number) => {
    if (width < MOBILE_WIDTH) return mobileHeaders;
    if (width < WIDE_WIDTH) return headers.filter(({ accessor }) => !['description', 'originName'].includes(accessor));
    return headers;
};

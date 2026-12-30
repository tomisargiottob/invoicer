import StatusTypes from '../../class/Invoice/types/StatusTypes';

export const statusFilters: { value: StatusTypes | ''; label: string }[] = [
    { value: '', label: 'Todos los estados' },
    { value: StatusTypes.PENDING, label: 'Pendientes' },
    { value: StatusTypes.PROCESSED, label: 'Procesadas' },
    { value: StatusTypes.REJECTED, label: 'Rechazadas' },
];

export const headers = [
    { accessor: 'number', title: 'N°', width: '5%' },
    { accessor: 'date', title: 'FECHA', width: '10%' },
    // { accessor: 'fullname', title: 'EMISOR', width: '20%' },
    {
      accessor: 'destinatary',
      title: 'DESTINATARIO',
      width: '20%',
    },
    {
      accessor: 'description',
      title: 'DESCRIPCIÓN',

      width: '30%',
    },
    { accessor: 'invoiceType', title: 'TIPO', width: '20%' },
    {
      accessor: 'status',
      title: 'ESTADO',
      width: '10%',
    },
    {
      accessor: 'actions',
      width: 10,
      title: '',
    },
  ]
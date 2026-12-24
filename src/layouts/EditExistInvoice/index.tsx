import './index.css';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Button from '../../components/Button';
import Card from '../../components/Card';
import ErrorMessage from '../../components/ErrorMessage';
import Input from '../../components/Input';
import SecondaryButton from '../../components/SecondaryButton';
import Title from '../../components/Title';
import LabelValue from '../../components/LabelValue';
import Select, { ISelectItemProps } from '../../components/Select';
import ValidationException from '../../class/Invoice/Exceptions/ValidationException';
import Invoice from '../../class/Invoice/Invoice';
import StatusTypes from '../../class/Invoice/types/StatusTypes';
import 'toastify-js/src/toastify.css';
import InvoiceTypes, {
  InvoiceTypeMessage,
} from '../../class/Invoice/types/InvoiceTypes';
import { CUIT_DOCUMENT_TYPE, DNI_DOCUMENT_TYPE, FINAL_CONSUMER_DOCUMENT_TYPE, FINAL_CONSUMER_RECIPIENT } from '../../class/Invoice/types/DocumentTypes';
import { allowsFinalConsumer, getDefaultVatCondition, getVatConditions, isVatConditionAllowed, vatConditionLabel } from '../../class/Invoice/types/VatConditions';
import React from 'react'
import { useDispatch } from 'react-redux';
import { useAppSelector } from '../../store/store';
import { createInvoice, getInvoices, getNextInvoiceNumber } from '../../requests/invoiceRequests';
import { setCuitBalances, setCuitInvoices } from '../../store/CuitSlice';
import { getBalances } from '../../requests/balanceRequests';
import { RegisterTypes, defaultInvoiceType } from '../../class/Profile/types/RegisterTypes';
import InvoiceV1 from '../../class/Invoice/InvoiceV1';
import { InvoiceItem } from '../../class/Invoice/interface/IInvoice';
import ItemCreation from '../NewInvoice/ItemCreation';

const documentTypes: ISelectItemProps[] = [
  { value: DNI_DOCUMENT_TYPE, message: 'DNI' },
  { value: CUIT_DOCUMENT_TYPE, message: 'CUIT' },
];
const finalConsumerOption: ISelectItemProps = { value: FINAL_CONSUMER_DOCUMENT_TYPE, message: 'Consumidor Final' };

const EditExistInvoice = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [number, setNumber] = useState(0);
  const [invoiceType, setInvoiceType] = useState<InvoiceTypes | null>(null)
  const [date, setDate] = useState(new Date());
  const [destinatary, setDestinatary] = useState('');
  const [destinataryDocumentType, setDestinataryDocumentType] =
    useState<ISelectItemProps | null>(null);
  const [destinataryDocument, setDestinataryDocument] = useState('');
  const [destinataryVatCondition, setDestinataryVatCondition] = useState<number | undefined>();
  const [items, setItems] = useState<any[]>([{
    id: 0,
    description: '',
    iva: 0,
    unitValue: 0,
    units: 0,
  }])
  const [errors, setErrors] = useState<Array<string> | null>(null);
  const isFinalConsumer = destinataryDocumentType?.value === FINAL_CONSUMER_DOCUMENT_TYPE
  // Lo que se muestra es lo que se envía. Lo escrito a mano se conserva por si cambia de opción
  const recipient = isFinalConsumer ? FINAL_CONSUMER_RECIPIENT : { destinatary, destinataryDocument }

  const invoiceNumber = params.getAll('invoiceNumber')[0];
  const isCredit = Boolean(params.getAll('credit')[0]);

  const dispatch = useDispatch()
  const cuit = useAppSelector((state) => state.cuit)
  const user = useAppSelector((state) => state.user)
  
  useEffect(() => {
    if (!cuit.currentInvoice) {
      navigate('/');
    } else {
      const invoice = cuit.invoices.find((invoice) => invoice._id === cuit.currentInvoice)!
      const wasFinalConsumer = invoice.destinataryDocumentType === FINAL_CONSUMER_DOCUMENT_TYPE
      setDestinatary(wasFinalConsumer ? '' : invoice.destinatary);
      setInvoiceType(isCredit ? getCreditInvoice(invoice.invoiceType) : invoice.invoiceType )
      setDate(new Date(invoice.date))
      setDestinataryDocument(wasFinalConsumer ? '' : invoice.destinataryDocument);
      setDestinataryDocumentType(
        [...documentTypes, finalConsumerOption].find(({ value }) => value === invoice.destinataryDocumentType)
          || { value: CUIT_DOCUMENT_TYPE, message: 'CUIT' }
      );
      setDestinataryVatCondition(isVatConditionAllowed(invoice.destinataryVatCondition, invoice.invoiceType)
        ? invoice.destinataryVatCondition
        : getDefaultVatCondition(invoice.destinataryDocumentType, invoice.invoiceType))
      setItems(invoice.items)
    }
  }, [invoiceNumber, navigate]);

  useEffect(() => {
    
    const searchInvoiceNumber = async () => {
      if (
        !cuit.tokenExpires ||
        new Date(cuit?.tokenExpires) <= new Date()
      ) {
        navigate('/');
      }
      if(invoiceType) {
        try {
          const data = await getNextInvoiceNumber({user, cuit: cuit.id, invoiceType})
          setNumber(
            Number(
              data.nextInvoiceNumber
            )
          );
        } catch (err: any) {
          setErrors([err.response?.data?.message || 'No se pudo obtener el número de factura. Volvé a intentarlo.'])
        }
      }
    };

    searchInvoiceNumber();
  }, [navigate, invoiceType]);

  const getCreditInvoice = (invoiceType: InvoiceTypes) => {
    if (invoiceType === InvoiceTypes.A) return InvoiceTypes.NOTA_CREDITO_A;
    if (invoiceType === InvoiceTypes.B) return InvoiceTypes.NOTA_CREDITO_B;
    if (invoiceType === InvoiceTypes.C) return InvoiceTypes.NOTA_CREDITO_C;

    return InvoiceTypes.NOTA_CREDITO_C;
  };

  const createNewInvoice = async () => {
    try {
      setErrors(null);
      const invoice = new Invoice({
        number,
        date: date,
        ...recipient,
        destinataryDocumentType: String(destinataryDocumentType?.value),
        destinataryAddress: '',
        destinataryVatCondition,
        items,
        status: StatusTypes.PENDING,
        asociatedInvoice: cuit.invoices.find((invoice) => invoice._id === cuit.currentInvoice)?.number,
        invoiceType: invoiceType!,
        version: 'v2'
      });
      await createInvoice({ user, cuit: cuit.id, invoice })
      navigate('/');
      const response = await getInvoices({ user, cuit: cuit.id })
      dispatch(setCuitInvoices({invoices: response.invoices, totalInvoices: response.count}))
      const balances = await getBalances({user, cuit: cuit.id})
      dispatch(setCuitBalances({balances}))
    } catch (error: any) {
      if (error instanceof ValidationException) {
        setErrors(error.getDetailedErrors());
      } else if(error.response.data.message){
        setErrors([error.response.data.message])
      }
    }
  };

  return (
    <div className="edit-invoice-card-container">
      <Card>
        <div className="edit-invoice-card-title">
          <Title>Crea una {isCredit ? 'Nota de credito' : 'Factura'}</Title>
        </div>
        <div className="edit-invoice-card-body">
          <div className="edit-invoice-card-body-item">
            <LabelValue
              label={`${isCredit ? 'Nota de credito' : 'Factura'} N°`}
              value={number.toString().padStart(8, '0')}
              containerStyle={{ width: '20%' }}
            />
            <Input
              label="FECHA"
              containerStyle={{ width: '55%' }}
              type="date"
              value={`${date.getFullYear()}-${("0" + (date.getMonth() + 1)).slice(-2)}-${("0" + date.getDate()).slice(-2)}`}
              onChange={(event) => {
                const dateInput = new Date(event.target.value);
                dateInput.setDate(dateInput.getDate() + 1);
                setDate(dateInput);
              }}
            />
            <LabelValue
              label="TIPO"
              value={InvoiceTypeMessage(
                isCredit
                  ? getCreditInvoice(
                    cuit.invoices.find((invoice) => invoice._id === cuit.currentInvoice)!.invoiceType
                    )
                  : cuit.invoices.find((invoice) => invoice._id === cuit.currentInvoice)!.invoiceType
              )}
              containerStyle={{ width: '25%' }}
            />            
          </div>
          <div className="edit-invoice-card-body-item">
            <LabelValue
              label="EMISOR"
              value={`${
                cuit.fullname
              } ( ${
                cuit.cuit
              })`}
            />
            <Input
              label="DESTINATARIO"
              containerStyle={{ width: '50%' }}
              onChange={(event) => {
                setDestinatary(event.target.value);
              }}
              value={recipient.destinatary}
              disabled={isFinalConsumer}
            />
          </div>
          <div className="edit-invoice-card-body-item">
          </div>
          <div className="edit-invoice-card-body-item">
            <Select
              label="TIPO DE DOCUMENTO"
              items={allowsFinalConsumer(invoiceType) ? [...documentTypes, finalConsumerOption] : documentTypes}
              containerStyle={{ width: '20%' }}
              onSelect={(selected: ISelectItemProps) => {
                setDestinataryDocumentType(selected);
                if (selected.value !== destinataryDocumentType?.value) {
                  setDestinataryVatCondition(getDefaultVatCondition(selected.value, invoiceType));
                }
              }}
            >
              {destinataryDocumentType?.message || 'SELECCIONAR'}
            </Select>
            <Input
              label="DOCUMENTO DESTINATARIO"
              containerStyle={{ width: '75%' }}
              onChange={(event) => {
                setDestinataryDocument(event.target.value);
              }}
              value={recipient.destinataryDocument}
              disabled={isFinalConsumer}
            />
          </div>
          <div className="edit-invoice-card-body-item">
            <Select
              label="CONDICIÓN FRENTE AL IVA"
              disabled={isFinalConsumer}
              items={getVatConditions(invoiceType).map(({ code, label }) => ({ value: String(code), message: label }))}
              containerStyle={{ width: '100%' }}
              onSelect={(selected: ISelectItemProps) => {
                setDestinataryVatCondition(Number(selected.value));
              }}
            >
              {vatConditionLabel(destinataryVatCondition) || 'SELECCIONAR'}
            </Select>
          </div>
          <ItemCreation items={items} setItems={setItems}></ItemCreation>
        </div>
        <div className="edit-invoice-card-footer">
          <SecondaryButton onClick={() => navigate('/')}>
            VOLVER
          </SecondaryButton>
          <Button onClick={createNewInvoice}>CREAR {isCredit ? 'NOTA DE CREDITO' : 'FACTURA'}</Button>
        </div>
        {errors && (
          <ErrorMessage>
            <ul>
              {errors.map((errorItem) => (
                <li key={errorItem}>{errorItem}</li>
              ))}
            </ul>
          </ErrorMessage>
        )}
      </Card>
    </div>
  );
};

export default EditExistInvoice;

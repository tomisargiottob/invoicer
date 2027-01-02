import './index.css';
import Navbar from '../../components/Navbar';
import Button from '../../components/Button';
import Table from '../../components/Table';
import StatusLabel from '../../components/StatusLabel';
import toast from '../../components/Toast';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { faAddressCard } from '@fortawesome/free-solid-svg-icons';
import { invoiceTypeLabel, invoiceTypeShortLabel } from '../../class/Invoice/types/InvoiceTypes';
import Input from '../../components/Input';
import SystemAuth from '../../class/SystemAuth/SystemAuth';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import React from 'react'
import { isActiveCuit, store, useAppSelector } from '../../store/store';
import { getUserCuit, getUserCuits } from '../../requests/cuitRequests';
import { useDispatch } from 'react-redux';
import { setUserCuitAccounts } from '../../store/UserSlice';
import Spinner from "../../components/Spinner/Spinner";
import CuitHeader from '../../components/CuitHeader';
import CuitSelection from '../../components/CuitSelection';
import MonotributoLimit, { MonotributoUsage } from '../../components/MonotributoLimit';
import InvoiceBatchStatus from '../../components/InvoiceBatchStatus';
import { CuitAccount, hasInvoicesFilters, InvoicesFilters, setActiveCuitAccount, setCuitBalances, setCuitInvoices, setInvoicesFilters, unsetCuitAccount } from '../../store/CuitSlice';
import { getInvoices } from '../../requests/invoiceRequests';
import IBalance from '../../class/Profile/interface/IBalance';
import { getBalances } from '../../requests/balanceRequests';
import { getRecurringInvoices } from '../../requests/recurringRequests';
import useWindowDimensions from '../../utils/useWindowDimensions';
import useInvoiceBatch from '../../utils/useInvoiceBatch';
import { demoProfile } from '../../demo/session';
import { convertDateToDDMMAAAASeparated, formatRoundedCurrency, formatInvoiceNumber } from '../../utils/utils';
import { getHeaders, getTypeFilters, originFilters, periodFilters, statusFilters } from './utils';
import StatusTypes from '../../class/Invoice/types/StatusTypes';
import { invoiceOriginNames } from '../../class/Invoice/types/InvoiceOrigins';
import RemoveCuit from './RemoveCuit';
import CertificateStatus from './CertificateStatus';
import DelegationStatus from './DelegationStatus';
import Invoice from '../../class/Invoice/Invoice';
import InvoiceV1 from '../../class/Invoice/InvoiceV1';
import { getInvoiceTotal } from '../ViewInvoice/InvoiceItems';
import SendInvoiceDialog from '../ViewInvoice/SendInvoiceDialog';
import InvoiceActions from './InvoiceActions';


const Home = () => {
  const navigate = useNavigate();
  const user = useAppSelector((state) => state.user)
  const [selectedProfile, setSelectedProfile] = useState<CuitAccount | undefined>();
  // Con un solo CUIT no hay nada que elegir: se entra directo
  const onlyAccount = user.cuitAccounts.length === 1 ? user.cuitAccounts[0] : undefined
  const [balance, setBalance] = useState(0);
  // Hasta que lleguen los CUIT no se sabe si la cuenta está vacía
  const [loading, setLoading] = useState(!user.cuitAccounts.length)
  const [loadingInvoices, setLoadingInvoices] = useState(false)
  const [balanceFetched, setBalanceFetched] = useState(false)
  const [userAuthenticated, setUserAuthenticated] = useState(false)
  const [invoicesToApprove, setInvoicesToApprove] = useState(0)
  const [invoiceToSend, setInvoiceToSend] = useState<Invoice>()
  const { width } = useWindowDimensions();
  const { batch, stop, dismiss } = useInvoiceBatch();

  const cuit = useAppSelector((state) => state.cuit)
  // Al volver de una factura se conserva la búsqueda
  const [finder, setFinder] = useState(cuit.invoicesFilters.search);

  // Si se filtra otra vez antes de que respondan, vale solo el último pedido
  const lastRequest = useRef(0)

  const dispatch = useDispatch()

  const loadProfiles = async () => {
    try {
      setLoading(true)
      const userCuits = await getUserCuits({user})
      if(userCuits && userCuits.length) {
        dispatch(setUserCuitAccounts({cuitAccounts: userCuits}))
      }
      setLoading(false)
    } catch (err: any) {
      setLoading(false)
      console.log(err)
    }
  };

  useEffect(() => {
    // Al cambiar de CUIT se descarta la búsqueda anterior
    setFinder(cuit.invoicesFilters.search)
    setInvoiceToSend(undefined)
  }, [cuit.id]);

  useEffect(() => {
    if(selectedProfile) {
      const timer = setTimeout(() => {
        fetchInvoices({search: finder})
      }, 1000);
  
      return () => clearTimeout(timer);
    }
  }, [finder]); 

  const fetchInvoices = async ({page = 1, search}: {page?: number, search: string}) => {
    const cuitId = selectedProfile?.id ?? cuit.id
    // Del store y no del render: puede haber cambiado mientras AFIP respondía
    const filters = {...store.getState().cuit.invoicesFilters, search}
    const request = lastRequest.current + 1
    lastRequest.current = request
    setLoadingInvoices(true)
    try {
      const response = await getInvoices({ user, cuit: cuitId, skip: (page - 1) * visiblesInvoices, filters })
      if(!isActiveCuit(cuitId) || request !== lastRequest.current) return
      // La última página pudo quedar vacía, por ejemplo al verificar la única pendiente que tenía
      if(!response.invoices.length && response.count && page > 1) {
        await fetchInvoices({page: page - 1, search})
        return
      }
      dispatch(setCuitInvoices({invoices: response.invoices, totalInvoices: response.count, page, filters}))
    } catch (err) {
      if(!isActiveCuit(cuitId) || request !== lastRequest.current) return
      toast.error('No se pudieron cargar las facturas. Volvé a intentarlo.')
    }
    setLoadingInvoices(false)
  }

  useEffect(() => {
    // Mientras se veía una factura pudo dejar de estar pendiente. También llega así desde la visión global
    if(cuit.id && hasInvoicesFilters(cuit.invoicesFilters)) fetchInvoices({page: cuit.invoicesPage, search: cuit.invoicesFilters.search})
  }, []);

  const onFiltersChange = (changes: Partial<InvoicesFilters>) => {
    dispatch(setInvoicesFilters({...cuit.invoicesFilters, search: finder, ...changes}))
    fetchInvoices({search: finder})
  }

  useEffect(() => {
    const onSelectedProfile = async () => {
      if(selectedProfile && Object.keys(selectedProfile).length && (!selectedProfile.tokenExpires || new Date(cuit?.tokenExpires) <= new Date()) && !userAuthenticated) {
        setUserAuthenticated(true)
        const authenticated = await SystemAuth.authenticate(user, selectedProfile, dispatch, setActiveCuitAccount)
        if(authenticated && !cuit.invoices.length) {
          await fetchInvoices({search: store.getState().cuit.invoicesFilters.search})
        }
      }
    };
    onSelectedProfile()
  },[selectedProfile])


  const retryConnection = async () => {
    // Desde que se cargó la página pudimos haber aprobado la delegación
    const profile = await getUserCuit({user, id: cuit.id}).catch(() => cuit)
    if(!isActiveCuit(cuit.id)) return
    await SystemAuth.authenticate(user, profile, dispatch, setActiveCuitAccount)
  }

  const onPageChange = async (selectedPage: number) => {
    await fetchInvoices({page: selectedPage, search: cuit.invoicesFilters.search})
  }

  useEffect(() => {
    if(!cuit.id) {
      setSelectedProfile(onlyAccount)
      setUserAuthenticated(false)
      setBalanceFetched(false)
    } else {
      setSelectedProfile(cuit)
    }
  },[cuit, onlyAccount])

  useEffect(() => {
    if (selectedProfile?.tokenExpires) {
      const interval = setInterval(async () => {
        try {
          if (
            ( new Date(selectedProfile.tokenExpires) <= new Date() )
          ) {
            await SystemAuth.authenticate(user, selectedProfile, dispatch, setActiveCuitAccount)
          }
        } catch (err) {
          console.error(err);
        }
      }, 20000);

      return () => clearInterval(interval);
    }
  }, [selectedProfile]);

  useEffect(() => {
    const loadBalance = async () => {
      let balances;
      if(selectedProfile?.id && cuit.id && !balanceFetched) {
        setBalanceFetched(true)
        balances = await getBalances({user, cuit: cuit.id})
        if(!isActiveCuit(cuit.id)) return
        dispatch(setCuitBalances({balances}))
      }
      setBalance((balances || cuit.balances).reduce((totalBalance: number, balance: IBalance) => {
        return totalBalance + balance.amount
      },0))
    }
    loadBalance()
  }, [selectedProfile]);

  useEffect(() => {
    if(user.id && !user.cuitAccounts.length) {
      loadProfiles();
    }
  }, [user.id, user.cuitAccounts]);

  useEffect(() => {
    setInvoicesToApprove(0)
    if(!cuit.id) return
    getRecurringInvoices({user, cuit: cuit.id})
      .then(({runs}) => {
        if(isActiveCuit(cuit.id)) setInvoicesToApprove(runs.filter(({status}) => status === 'TO_APPROVE').length)
      })
      .catch(console.error)
  }, [cuit.id]);

  const roundUp = (num: number, precision: number) => {
    const precisionV = 10 ** precision;
    return Math.ceil(num * precisionV) / precisionV;
  };

  const visiblesInvoices = 10;

  const isConnected = Boolean(
    cuit?.tokenExpires && new Date(cuit.tokenExpires) >= new Date()
  );

  const renderFilter = (label: string, name: keyof InvoicesFilters, options: { value: string; label: string }[]) => (
    <select
      className="input"
      aria-label={label}
      value={cuit.invoicesFilters[name]}
      disabled={!cuit.id}
      onChange={(event) => onFiltersChange({[name]: event.target.value})}
    >
      {options.map(({ value, label: text }) => <option key={value} value={value}>{text}</option>)}
    </select>
  )

  const rows = cuit.invoices.map((invoice) => {
    const fullNumber = formatInvoiceNumber(invoice.number, invoice.issuer?.salePoint ?? cuit.salePoint)
    const date = convertDateToDDMMAAAASeparated(invoice.date)
    const description = invoice.version === 'v1'
      ? (invoice as unknown as InvoiceV1).description
      : invoice.items.map((item) => item.description).join(', ')
    const isCreditNote = invoice.invoiceType.startsWith('NOTA')
    const status = <StatusLabel status={invoice.status} annulled={invoice.annulled} />
    const amount = <strong className="home-nowrap">{formatRoundedCurrency(getInvoiceTotal(invoice) * (isCreditNote ? -1 : 1))}</strong>
    const actions = <InvoiceActions invoice={invoice} cuit={cuit} isConnected={isConnected} onSend={() => setInvoiceToSend(invoice)} />
    return {
      _id: invoice._id,
      fullNumber: <span className="home-nowrap">{fullNumber}</span>,
      date: <span className="home-nowrap">{date}</span>,
      destinatary: <span className="home-destinatary">{invoice.destinatary}</span>,
      mobileDestinatary: (
        <>
          <span className="home-destinatary">{invoice.destinatary}</span>
          <span className="home-invoice-detail">
            <span className="home-nowrap">{fullNumber}</span>
            <span>{date}</span>
            {isCreditNote && <span>{invoiceTypeLabel(invoice.invoiceType)}</span>}
            {(invoice.annulled || invoice.status !== StatusTypes.PROCESSED) && status}
          </span>
        </>
      ),
      description: <span className="home-description" title={description}>{description}</span>,
      invoiceType: <span className="home-nowrap" title={invoiceTypeLabel(invoice.invoiceType)}>{invoiceTypeShortLabel(invoice.invoiceType)}</span>,
      originName: invoice.origin ? invoiceOriginNames[invoice.origin] : '—',
      status,
      amount,
      mobileAmount: <>{amount}{actions}</>,
      actions,
    };
  });

  return (
    <div className="container">
      <Navbar
        selectedProfile={selectedProfile}
        onSelectedProfile={(profile) => {
          if (profile.id === selectedProfile?.id) return
          setSelectedProfile(undefined)
          setUserAuthenticated(false)
          setBalanceFetched(false)
          dispatch(unsetCuitAccount())
          setSelectedProfile(profile)
          dispatch(setActiveCuitAccount({cuit: profile}))
        }}
        paymentRequired={user.paymentRequired}
      />
      {
        loading || (onlyAccount && !selectedProfile) ? <><Spinner /></> :
        user.cuitAccounts.length ? !selectedProfile?.cuit ? <CuitSelection selectProfile={setSelectedProfile}/>:
        <main className="home">
          <CuitHeader profile={selectedProfile} isConnecting />
          {cuit.connectionError && (cuit.delegated || cuit.delegationRequestedAt
            ? <DelegationStatus cuit={cuit} error={cuit.connectionError} onRetry={retryConnection} />
            : <CertificateStatus cuit={cuit} error={cuit.connectionError} onRetry={retryConnection} />
          )}
          {invoicesToApprove > 0 && (
            <section className="home-panel home-balance">
              <strong className="home-approval">
                {invoicesToApprove === 1 ? 'Tenés 1 factura para aprobar' : `Tenés ${invoicesToApprove} facturas para aprobar`}
              </strong>
              <Button className="home-primary-button" onClick={() => navigate('/recurringInvoices')}>Revisar</Button>
            </section>
          )}
          {batch && <InvoiceBatchStatus key={batch.id} batch={batch} onStop={stop} onDismiss={dismiss} />}
          <section className="home-panel home-balance">
            <div>
              <span className="home-balance-label">Facturado en los últimos 12 meses</span>
              <div className="home-balance-total">
                <strong>{formatRoundedCurrency(balance)}</strong>
                <MonotributoUsage amount={balance} />
              </div>
            </div>
            <div className="home-actions">
              <Button
                className="home-link-button import-balance-icon"
                disabled={!cuit.id}
                onClick={() =>
                  navigate(
                    `importBalance?profile=${JSON.stringify(selectedProfile)}`
                  )
                }
              >
                Importar facturación
              </Button>
              <Button
                className="home-link-button"
                disabled={!cuit.id}
                onClick={() =>
                  navigate(
                    `viewBalance?profile=${JSON.stringify(selectedProfile)}`
                  )
                }
              >
                Ver detalle
              </Button>
            </div>
            <MonotributoLimit amount={balance} />
          </section>
          <section className="home-panel">
            <div className="home-panel-header">
              <h2>Facturas</h2>
              <div className="home-actions">
                {isConnected && <>
                  <Button
                    className="masive-invoice-button"
                    onClick={() =>
                      navigate(
                        `/importInvoices`
                      )
                    }
                  >
                    Carga masiva
                  </Button>
                  <Button
                    className="home-primary-button"
                    onClick={() => {
                      navigate(
                        `/newInvoice`
                      );
                    }}
                  >
                    Nueva factura
                  </Button>
                </>}
              </div>
            </div>
            <div className="home-search">
              <Input
                placeholder="Buscá entre tus facturas"
                value={finder}
                onChange={(event) => setFinder(event.target.value)}
              />
              {renderFilter('Período de las facturas', 'period', periodFilters)}
              {renderFilter('Tipo de comprobante', 'type', getTypeFilters(cuit.registerType))}
              {renderFilter('Estado de las facturas', 'status', statusFilters)}
              {renderFilter('Origen de las facturas', 'origin', originFilters)}
            </div>
            <Table
              loading={loadingInvoices}
              headers={getHeaders(width)}
              emptyMessage={hasInvoicesFilters(cuit.invoicesFilters) ? 'Ninguna factura coincide con los filtros' : undefined}
              values={rows}
              total={
                cuit.totalInvoices
              }
              page={cuit.invoicesPage}
              totalPages={roundUp(
                cuit.totalInvoices / visiblesInvoices,
                0
              )}
              onChangePage={(selectedPage: number) => onPageChange(selectedPage)
              }
            />
          </section>
          {!demoProfile && <RemoveCuit key={selectedProfile.id} cuit={selectedProfile} />}
        </main> :
        <main className="home-empty">
          <section className="home-panel home-empty-panel">
            <span className="home-empty-icon"><FontAwesomeIcon icon={faAddressCard} /></span>
            <h1>Agregá tu primer CUIT</h1>
            <p>Todavía no tenés ninguno. Para empezar a facturar son tres pasos, y se hacen una sola vez.</p>
            <ol className="home-empty-steps">
              <li>Creá un punto de venta en ARCA</li>
              <li>Autorizá a Facturama en ARCA</li>
              <li>Agregá tu CUIT en Facturama</li>
            </ol>
            <div className="home-empty-actions">
              <Button className="home-primary-button" onClick={() => navigate('/newProfile')}>Agregar CUIT</Button>
              <Button className="home-link-button" onClick={() => navigate('/instructions')}>Ver instrucciones</Button>
              <Link className="home-demo-link" to="/demo">Ver una cuenta de ejemplo</Link>
            </div>
          </section>
        </main>
      }
      {invoiceToSend && (
        <SendInvoiceDialog invoice={invoiceToSend} cuit={cuit} onClose={() => setInvoiceToSend(undefined)} />
      )}
    </div>
  );
};

export default Home;

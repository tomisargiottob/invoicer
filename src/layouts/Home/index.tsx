import './index.css';
import Navbar from '../../components/Navbar';
import Button from '../../components/Button';
import Table from '../../components/Table';
import StatusLabel from '../../components/StatusLabel';
import toast from '../../components/Toast';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  faAddressCard,
  faEye,
  faPencil,
} from '@fortawesome/free-solid-svg-icons';
import { invoiceTypeLabel } from '../../class/Invoice/types/InvoiceTypes';
import Input from '../../components/Input';
import SystemAuth from '../../class/SystemAuth/SystemAuth';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import React from 'react'
import { isActiveCuit, store, useAppSelector } from '../../store/store';
import { getUserCuit, getUserCuits } from '../../requests/cuitRequests';
import { useDispatch } from 'react-redux';
import { setUserCuitAccounts } from '../../store/UserSlice';
import Spinner from "../../components/Spinner/Spinner";
import CuitSelection from '../../components/CuitSelection';
import MonotributoLimit from '../../components/MonotributoLimit';
import InvoiceBatchStatus from '../../components/InvoiceBatchStatus';
import { CuitAccount, setActiveCuitAccount, setCuitBalances, setCuitInvoices, setCurrentInvoice, setInvoicesFilters, unsetCuitAccount } from '../../store/CuitSlice';
import { getInvoices } from '../../requests/invoiceRequests';
import IBalance from '../../class/Profile/interface/IBalance';
import { getBalances } from '../../requests/balanceRequests';
import { getIntegrations } from '../../requests/salesRequests';
import { getRecurringInvoices } from '../../requests/recurringRequests';
import { getSalesChannelLogo, salesChannels } from '../../class/Invoice/types/SalesChannels';
import { format } from 'date-fns';
import useWindowDimensions from '../../utils/useWindowDimensions';
import useInvoiceBatch from '../../utils/useInvoiceBatch';
import { demoProfile } from '../../demo/session';
import { headers, originFilters, statusFilters } from './utils';
import { InvoiceOrigin, invoiceOriginNames } from '../../class/Invoice/types/InvoiceOrigins';
import StatusTypes from '../../class/Invoice/types/StatusTypes';
import RemoveCuit from './RemoveCuit';
import CertificateStatus from './CertificateStatus';
import DelegationStatus from './DelegationStatus';
import InvoiceV1 from '../../class/Invoice/InvoiceV1';
import PrintInvoiceButton, { isPrintable } from '../../components/PdfDownload/PrintInvoiceButton';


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
  const [hasSalesAccounts, setHasSalesAccounts] = useState(false)
  const [invoicesToApprove, setInvoicesToApprove] = useState(0)
  const [tableTitles, setTableTitles] = useState(headers)
  const { height, width } = useWindowDimensions();
  const { batch, stop, dismiss } = useInvoiceBatch();

  const cuit = useAppSelector((state) => state.cuit)
  // Al volver de una factura se conserva la búsqueda
  const [finder, setFinder] = useState(cuit.invoicesFilter);

  // Si se filtra otra vez antes de que respondan, vale solo el último pedido
  const lastRequest = useRef(0)

  const dispatch = useDispatch()

  useEffect(() => {
    if(width < 800) {
      const mobileTitles = headers.filter((header) => !['description','invoiceType','originName','status'].includes(header.accessor))
      setTableTitles(mobileTitles)
    } else {
      setTableTitles(headers)
    }
  },[width])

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
    setFinder(cuit.invoicesFilter)
  }, [cuit.id]);

  useEffect(() => {
    if(selectedProfile) {
      const timer = setTimeout(() => {
        fetchInvoices({filter: finder})
      }, 1000);
  
      return () => clearTimeout(timer);
    }
  }, [finder]); 

  const fetchInvoices = async ({page = 1, filter}: {page?: number, filter?: string}) => {
    const cuitId = selectedProfile?.id ?? cuit.id
    // Del store y no del render: puede haber cambiado mientras AFIP respondía
    const { invoicesStatus: status, invoicesOrigin: origin } = store.getState().cuit
    const request = lastRequest.current + 1
    lastRequest.current = request
    setLoadingInvoices(true)
    try {
      const response = await getInvoices({ user, cuit: cuitId, skip: (page - 1) * visiblesInvoices, filter, status, origin })
      if(!isActiveCuit(cuitId) || request !== lastRequest.current) return
      // La última página pudo quedar vacía, por ejemplo al verificar la única pendiente que tenía
      if(!response.invoices.length && response.count && page > 1) {
        await fetchInvoices({page: page - 1, filter})
        return
      }
      dispatch(setCuitInvoices({invoices: response.invoices, totalInvoices: response.count, page, filter, status, origin}))
    } catch (err) {
      if(!isActiveCuit(cuitId) || request !== lastRequest.current) return
      toast.error('No se pudieron cargar las facturas. Volvé a intentarlo.')
    }
    setLoadingInvoices(false)
  }

  useEffect(() => {
    // Mientras se veía una factura pudo dejar de estar pendiente. También llega así desde la visión global
    if(cuit.id && (cuit.invoicesStatus || cuit.invoicesOrigin)) fetchInvoices({page: cuit.invoicesPage, filter: cuit.invoicesFilter})
  }, []);

  const onFiltersChange = (changes: {status?: StatusTypes | '', origin?: InvoiceOrigin | ''}) => {
    dispatch(setInvoicesFilters({status: cuit.invoicesStatus, origin: cuit.invoicesOrigin, filter: finder, ...changes}))
    fetchInvoices({filter: finder})
  }

  useEffect(() => {
    const onSelectedProfile = async () => {
      if(selectedProfile && Object.keys(selectedProfile).length && (!selectedProfile.tokenExpires || new Date(cuit?.tokenExpires) <= new Date()) && !userAuthenticated) {
        setUserAuthenticated(true)
        const authenticated = await SystemAuth.authenticate(user, selectedProfile, dispatch, setActiveCuitAccount)
        if(authenticated && !cuit.invoices.length) {
          await fetchInvoices({filter: store.getState().cuit.invoicesFilter})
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
    await fetchInvoices({page: selectedPage, filter: cuit.invoicesFilter})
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
    setHasSalesAccounts(false)
    if(!cuit.id) return
    const loadSalesAccounts = async () => {
      // Si no se pueden consultar, "Ventas" queda a la vista: esa pantalla muestra qué falta
      const hasAccounts = await getIntegrations({user, cuit: cuit.id})
        .then((integrations) => integrations.some(({accounts}) => accounts.length > 0))
        .catch(() => true)
      if(isActiveCuit(cuit.id)) setHasSalesAccounts(hasAccounts)
    }
    loadSalesAccounts()
  }, [cuit.id]);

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

  const invoicesVisibles = cuit.invoices
    .map((invoice) => {
      const parsedDate = new Date(invoice.date)
      return {
        ...invoice,
        fullname: cuit.fullname,
        date: format(
          new Date(parsedDate.getUTCFullYear(), parsedDate.getUTCMonth(), parsedDate.getUTCDate()),
          'dd/MM/yyyy',
        ).toString(),
        status: <StatusLabel status={invoice.status} annulled={invoice.annulled} />,
        invoiceType: invoiceTypeLabel(invoice.invoiceType),
        originName: invoice.origin ? invoiceOriginNames[invoice.origin] : '—',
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
          <header className="home-header">
            <div>
              <div className="home-title">
                <h1>{selectedProfile.fullname}</h1>
                <button
                  type="button"
                  className="home-edit"
                  aria-label="Editar datos del CUIT"
                  title="Editar datos"
                  disabled={!cuit.id}
                  onClick={() => navigate('/editProfile')}
                >
                  <FontAwesomeIcon icon={faPencil} />
                </button>
              </div>
              <p>CUIT {selectedProfile.cuit}</p>
            </div>
            <div className="home-actions home-header-actions">
              <span className={`home-connection ${isConnected ? 'home-connection-ok' : ''}`}>
                {isConnected ? 'Conectado a AFIP' : 'Sin conexión con AFIP'}
              </span>
              {isConnected && (
                <Button className="home-link-button home-integrations-button" onClick={() => navigate('/integrations')}>
                  Integraciones
                  <span className="home-integrations-logos">
                    {salesChannels.map((channel) => <img key={channel} src={getSalesChannelLogo(channel)} alt="" />)}
                  </span>
                </Button>
              )}
              <Button className="home-link-button" disabled={!cuit.id} onClick={() => navigate('/customers')}>
                Clientes
              </Button>
              <Button className="home-link-button" disabled={!cuit.id} onClick={() => navigate('/products')}>
                Productos
              </Button>
            </div>
          </header>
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
              <strong>$ {Number(balance).toLocaleString('es-AR')}</strong>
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
                <Button className="home-link-button" disabled={!cuit.id} onClick={() => navigate('/invoiceDesign')}>
                  Diseño de factura
                </Button>
                <Button className="home-link-button" disabled={!cuit.id} onClick={() => navigate('/recurringInvoices')}>
                  Facturas recurrentes
                </Button>
                {isConnected && <>
                  {hasSalesAccounts && (
                    <Button className="home-link-button" onClick={() => navigate('/sales')}>
                      Ventas
                    </Button>
                  )}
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
              <select
                className="input"
                aria-label="Estado de las facturas"
                value={cuit.invoicesStatus}
                disabled={!cuit.id}
                onChange={(event) => onFiltersChange({status: event.target.value as StatusTypes | ''})}
              >
                {statusFilters.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
              <select
                className="input"
                aria-label="Origen de las facturas"
                value={cuit.invoicesOrigin}
                disabled={!cuit.id}
                onChange={(event) => onFiltersChange({origin: event.target.value as InvoiceOrigin | ''})}
              >
                {originFilters.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            <Table
              loading={loadingInvoices}
              headers={tableTitles}
              values={invoicesVisibles.map((invoice, index) => {
                // Sin los textos ya formateados para la tabla
                const originalInvoice = cuit.invoices[index];
                const invoiceNumber = invoice._id;
                return {
                  ...invoice,
                  description: invoice.version === 'v1' ? (invoice as unknown as InvoiceV1).description : invoice.items.map((item) => item.description).join(', '),
                  actions: (
                    <div className="home-row-actions">
                      <button
                        type="button"
                        className="home-icon-button"
                        aria-label={`Ver ${invoice.invoiceType} ${invoice.number}`}
                        title="Ver"
                        onClick={() => {
                          dispatch(setCurrentInvoice({invoiceNumber}))
                          navigate(
                            `/viewInvoice?invoiceNumber=${invoiceNumber}`
                          )
                        }}
                      >
                        <FontAwesomeIcon icon={faEye} />
                      </button>
                      {isPrintable(originalInvoice) && (
                        <PrintInvoiceButton
                          className="home-icon-button"
                          invoice={originalInvoice}
                          cuit={cuit}
                          iconOnly
                        />
                      )}
                    </div>
                  ),
                };
              })}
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

    </div>
  );
};

export default Home;

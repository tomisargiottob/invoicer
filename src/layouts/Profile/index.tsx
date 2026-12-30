import '../../components/FormPage/index.css';
import './index.css';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import toast from '../../components/Toast';
import Navbar from '../../components/Navbar';
import Spinner from '../../components/Spinner/Spinner';
import { getUserCuits } from '../../requests/cuitRequests';
import { cancelSuscription, createSuscription } from '../../requests/paymentRequests';
import { getErrorMessage, getUserData, toUser } from '../../requests/userRequest';
import { setActiveCuitAccount, unsetCuitAccount } from '../../store/CuitSlice';
import { useAppSelector } from '../../store/store';
import { setUser, setUserCuitAccounts } from '../../store/UserSlice';
import { getQuote } from '../../utils/pricing';
import { formatCurrency } from '../../utils/utils';

const Profile = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useAppSelector((state) => state.user);
  const cuit = useAppSelector((state) => state.cuit);

  const [cuitsStatus, setCuitsStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  // Hasta que se edite, el campo muestra la cantidad del plan actual o, sin suscripción, los CUIT registrados
  const [cuitAmount, setCuitAmount] = useState<string | null>(null);
  // Hasta que se edite, el campo muestra el último correo usado o el de la cuenta
  const [payerEmail, setPayerEmail] = useState<string | null>(null);
  const [subscribing, setSubscribing] = useState(false);
  const [subscribeError, setSubscribeError] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const cancelDialog = useRef<HTMLDialogElement>(null);

  const loadCuits = async () => {
    try {
      setCuitsStatus('loading');
      const cuits = await getUserCuits({ user });
      dispatch(setUserCuitAccounts({ cuitAccounts: cuits }));
      setCuitsStatus('ready');
    } catch (err) {
      setCuitsStatus('error');
    }
  };

  useEffect(() => {
    if (user.id) loadCuits();
  }, [user.id]);

  useEffect(() => {
    // Al volver atrás desde Mercado Pago el navegador puede restaurar la página con el botón deshabilitado
    const onPageShow = () => setSubscribing(false);
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  const usedCuits = user.cuitAccounts.length;
  const availableCuits = Math.max(user.maxCuits - usedCuits, 0);
  const amountValue = cuitAmount ?? String(user.hasSubscription ? user.maxCuits : Math.max(usedCuits, 1));
  const payerEmailValue = payerEmail ?? (user.payerEmail || user.email);

  const { pricing } = user;
  const isValidAmount = (amount: number) => (
    Number.isInteger(amount) && amount >= 1 && (!pricing || amount <= pricing.maxCuits)
  );
  const quote = pricing && isValidAmount(Number(amountValue)) ? getQuote(Number(amountValue), pricing) : null;
  const planOptions = pricing
    ? [{ cuits: 1, price: pricing.cuitPrice }, ...pricing.plans.map(({ cuits, price }) => ({ cuits, price }))]
    : [];

  const getAmountError = (amount: number) => {
    if (!isValidAmount(amount)) {
      return pricing
        ? `Ingresá una cantidad de CUIT entre 1 y ${pricing.maxCuits}.`
        : 'Ingresá una cantidad de CUIT válida.';
    }
    if (cuitsStatus === 'ready' && amount < usedCuits) {
      return `Tenés ${usedCuits} CUIT registrados. Elegí ${usedCuits} o más, o eliminá los que no uses.`;
    }
    return '';
  };

  const onSubscribe = async (event: FormEvent) => {
    event.preventDefault();
    const amount = Number(amountValue);
    const amountError = getAmountError(amount);
    const emailError = !user.hasSubscription && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payerEmailValue.trim())
      ? 'Ingresá el correo de tu cuenta de Mercado Pago.'
      : '';
    setSubscribeError(amountError || emailError);
    if (amountError || emailError) return;
    try {
      setSubscribing(true);
      const order = await createSuscription(amount, user, user.hasSubscription ? undefined : payerEmailValue.trim());
      window.location.href = order.link;
    } catch (err) {
      setSubscribing(false);
      setSubscribeError(getErrorMessage(err, 'No se pudo actualizar la suscripción. Volvé a intentarlo.'));
    }
  };

  const refreshUser = async () => {
    try {
      const response = await getUserData(localStorage.getItem('logged_user')!);
      dispatch(setUser({ user: toUser(response) }));
    } catch (err) {
      // La suscripción ya se detuvo: el estado se actualiza al volver a cargar la página
      console.error(err);
    }
  };

  const onCancel = async () => {
    try {
      setCancelError('');
      setCancelling(true);
      await cancelSuscription(user);
      await refreshUser();
      cancelDialog.current?.close();
      toast.success('La suscripción se detuvo');
    } catch (err) {
      setCancelError(getErrorMessage(err, 'No se pudo detener la suscripción. Volvé a intentarlo o escribinos por WhatsApp.'));
    } finally {
      setCancelling(false);
    }
  };

  const openCancelDialog = () => {
    setCancelError('');
    cancelDialog.current?.showModal();
  };

  return (
    <>
      <Navbar
        selectedProfile={cuit.id ? cuit : undefined}
        onSelectedProfile={(profile) => {
          if (profile.id !== cuit.id) {
            // Descarta las facturas y la sesión de AFIP del CUIT anterior
            dispatch(unsetCuitAccount());
            dispatch(setActiveCuitAccount({ cuit: profile }));
          }
          navigate('/');
        }}
        paymentRequired={user.paymentRequired}
      />
      <main className="form-page">
        {!user.id ? <Spinner /> : (
          <div className="form-page-content">
            {/* Sin suscripción activa, el inicio redirige de nuevo a esta pantalla */}
            {!user.paymentRequired && (
              <button type="button" className="form-page-back" onClick={() => navigate('/')}>
                ← Volver al inicio
              </button>
            )}
            <header className="form-page-header">
              <div>
                <h1>Perfil</h1>
                <p>Tus datos y el plan de tu cuenta.</p>
              </div>
              <span className={`profile-status ${user.paymentRequired ? '' : 'profile-status-ok'}`}>
                {user.paymentRequired ? 'Cuenta inactiva' : 'Cuenta activa'}
              </span>
            </header>

            <section className="form-page-panel">
              <h2>Datos de la cuenta</h2>
              <dl className="form-page-fields profile-data">
                <div>
                  <dt>Nombre</dt>
                  <dd>{user.name}</dd>
                </div>
                <div>
                  <dt>Correo electrónico</dt>
                  <dd>{user.email}</dd>
                </div>
              </dl>
            </section>

            <section className="form-page-panel">
              <h2>CUIT de tu plan</h2>
              {cuitsStatus === 'loading' && <p className="profile-hint" role="status">Cargando tus CUIT…</p>}
              {cuitsStatus === 'error' && (
                <div className="profile-load-error" role="alert">
                  <p>No pudimos cargar tus CUIT.</p>
                  <button type="button" className="form-page-back" onClick={loadCuits}>Reintentar</button>
                </div>
              )}
              {cuitsStatus === 'ready' && (
                <>
                  <p className="profile-usage">
                    <strong>{usedCuits}</strong> de {user.maxCuits} en uso
                  </p>
                  <progress
                    className="profile-progress"
                    aria-label="CUIT en uso"
                    value={Math.min(usedCuits, user.maxCuits)}
                    max={user.maxCuits || 1}
                  />
                  <p className="profile-hint">
                    {availableCuits
                      ? `Podés agregar ${availableCuits} más.`
                      : 'Llegaste al límite de tu plan. Para agregar otro CUIT, ampliá la suscripción.'}
                  </p>
                </>
              )}
            </section>

            <form className="form-page-panel profile-subscription" onSubmit={onSubscribe} noValidate>
              <div>
                <h2>{user.hasSubscription ? 'Cambiar suscripción' : 'Activar suscripción'}</h2>
                <p className="profile-hint">
                  Elegí un plan o escribí la cantidad de CUIT que necesitás. Al continuar, te llevamos a Mercado Pago.
                </p>
              </div>
              {pricing && (
                <>
                  <div className="profile-plans" role="group" aria-label="Planes">
                    {planOptions.map(({ cuits, price }) => (
                      <button
                        key={cuits}
                        type="button"
                        className="profile-plan"
                        aria-pressed={quote?.cuits === cuits}
                        onClick={() => setCuitAmount(String(cuits))}
                      >
                        <span>{cuits} CUIT</span>
                        <strong>{formatCurrency(price)}</strong>
                        <span>por mes</span>
                      </button>
                    ))}
                  </div>
                  <p className="profile-hint">
                    Con menos de {pricing.plans[0].from} CUIT pagás {formatCurrency(pricing.cuitPrice)} por cada uno.
                    Desde el plan de {pricing.plans[0].cuits}, cada CUIT extra
                    suma {formatCurrency(pricing.extraCuitPrice)} por mes.
                  </p>
                </>
              )}
              <div className="form-page-fields">
                <label className="input-container">
                  <span className="input-label">Cantidad de CUIT</span>
                  <input
                    className="input"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={pricing?.maxCuits}
                    value={amountValue}
                    onChange={(event) => setCuitAmount(event.target.value)}
                  />
                </label>
                {!user.hasSubscription && (
                  <label className="input-container">
                    <span className="input-label">Correo de tu cuenta de Mercado Pago</span>
                    <input
                      className="input"
                      type="email"
                      autoComplete="email"
                      aria-describedby="profile-payer-hint"
                      value={payerEmailValue}
                      onChange={(event) => setPayerEmail(event.target.value)}
                    />
                  </label>
                )}
              </div>
              {!user.hasSubscription && (
                <p id="profile-payer-hint" className="profile-hint">
                  Usá el correo con el que entrás a Mercado Pago. Si es otro, pueden rechazarte el pago.
                </p>
              )}
              {subscribeError && <div className="form-page-errors" role="alert">{subscribeError}</div>}
              <div className="form-page-footer">
                <div aria-live="polite">
                  <span>Total por mes</span>
                  <strong>{quote ? formatCurrency(quote.price) : '—'}</strong>
                  {pricing && quote && (
                    <p className="profile-hint">
                      {quote.plan ? `Plan de ${quote.plan.cuits} CUIT` : `${quote.cuits} CUIT × ${formatCurrency(pricing.cuitPrice)}`}
                      {quote.extraCuits > 0 && ` + ${quote.extraCuits} extra × ${formatCurrency(pricing.extraCuitPrice)}`}
                    </p>
                  )}
                  {quote?.plan && quote.cuits > Number(amountValue) && (
                    <p className="profile-hint">
                      De {quote.plan.from} a {quote.cuits} CUIT se paga el plan de {quote.cuits}: podés usar hasta {quote.cuits}.
                    </p>
                  )}
                </div>
                <button type="submit" className="button form-page-submit" disabled={subscribing}>
                  {subscribing ? 'Abriendo Mercado Pago…' : 'Continuar a Mercado Pago'}
                </button>
              </div>
            </form>

            {user.hasSubscription && (
              <button type="button" className="profile-cancel" onClick={openCancelDialog}>
                Detener suscripción
              </button>
            )}

            <dialog ref={cancelDialog} className="form-page-dialog" aria-labelledby="profile-dialog-title">
              <h2 id="profile-dialog-title">¿Detener la suscripción?</h2>
              <p>
                Se frenan los cobros mensuales y no vas a poder facturar hasta que vuelvas a suscribirte. Tus CUIT
                y tus facturas se conservan.
              </p>
              {cancelError && <div className="form-page-errors" role="alert">{cancelError}</div>}
              <div className="form-page-actions">
                <button
                  type="button"
                  className="form-page-secondary"
                  onClick={() => cancelDialog.current?.close()}
                >
                  Volver
                </button>
                <button type="button" className="form-page-dialog-confirm" onClick={onCancel} disabled={cancelling}>
                  {cancelling ? 'Deteniendo…' : 'Detener suscripción'}
                </button>
              </div>
            </dialog>
          </div>
        )}
      </main>
    </>
  );
};

export default Profile;

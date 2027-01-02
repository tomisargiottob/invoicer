import '../../components/FormPage/index.css';
import './index.css';
import { FormEvent, useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { monotributoLimits } from '../../class/Profile/types/MonotributoCategories';
import { RegisterTypes } from '../../class/Profile/types/RegisterTypes';
import Input from '../../components/Input';
import toast from '../../components/Toast';
import { updateMonotributoAlerts } from '../../requests/cuitRequests';
import { setActiveCuitAccount } from '../../store/CuitSlice';
import { useAppSelector } from '../../store/store';
import { setUserCuitAccounts } from '../../store/UserSlice';
import { formatCurrency } from '../../utils/utils';

// Los límites se repiten en el backend (services/monotributoAlertService.js)
const MAX_ALERTS = 5;

const isValidAlert = (alert: string) => /^\d{1,3}$/.test(alert.trim()) && Number(alert) >= 1 && Number(alert) <= 100;

const MonotributoAlerts = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const user = useAppSelector((state) => state.user);
  const cuit = useAppSelector((state) => state.cuit);

  const [alerts, setAlerts] = useState(() => (cuit.monotributoAlerts ?? []).map(String));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const category = cuit.registerType === RegisterTypes.MONOTRIBUTO ? cuit.monotributoCategory : undefined;

  useEffect(() => {
    // Al recargar la página se pierde el CUIT elegido. Sin categoría no hay tope del cual avisar
    if (!cuit.id || !category) navigate('/');
  }, [cuit.id, category, navigate]);

  if (!cuit.id || !category) return null;

  const limit = monotributoLimits[category];

  const onSave = async (event: FormEvent) => {
    event.preventDefault();
    if (!alerts.every(isValidAlert)) {
      setError('Cada alerta tiene que ser un número entero del 1 al 100.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const updated = await updateMonotributoAlerts({ user, id: cuit.id, alerts: alerts.map(Number) });
      dispatch(setUserCuitAccounts({
        cuitAccounts: user.cuitAccounts.map((account) => (account.id === updated.id ? updated : account)),
      }));
      dispatch(setActiveCuitAccount({ cuit: updated }));
      navigate('/');
      toast.success(alerts.length ? 'Las alertas se guardaron' : 'Las alertas quedaron desactivadas');
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  return (
    <main className="form-page monotributo-alerts">
      <form className="form-page-content" onSubmit={onSave} noValidate>
        <button type="button" className="form-page-back" onClick={() => navigate('/')}>
          ← Volver al inicio
        </button>
        <header className="form-page-header">
          <div>
            <h1>Alertas de facturación</h1>
            <p>{cuit.fullname} · CUIT {cuit.cuit}</p>
          </div>
        </header>
        <p className="monotributo-alerts-text">
          Te avisamos cuando lo facturado en los últimos 12 meses llegue a estos porcentajes del tope de la
          categoría {category}, que es de {formatCurrency(limit)}. Vas a ver el aviso en el inicio y les enviamos un
          correo a todos los usuarios de tu cuenta.
        </p>

        <section className="form-page-panel">
          <h2>Porcentajes</h2>
          {alerts.length > 0 ? (
            <ul className="monotributo-alerts-list">
              {alerts.map((alert, index) => (
                <li key={index}>
                  <Input
                    label={`Alerta ${index + 1} (% del tope)`}
                    maxLength={3}
                    value={alert}
                    onChange={(event) => setAlerts(alerts.map((item, position) => (position === index ? event.target.value : item)))}
                  />
                  <button
                    type="button"
                    className="monotributo-alerts-remove"
                    aria-label={`Quitar alerta ${index + 1}`}
                    onClick={() => setAlerts(alerts.filter((_, position) => position !== index))}
                  >
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="monotributo-alerts-empty">
              Sin porcentajes, las alertas quedan desactivadas. Agregá al menos uno para recibirlas.
            </p>
          )}
          {alerts.length < MAX_ALERTS && (
            <button type="button" className="form-page-secondary" onClick={() => setAlerts([...alerts, ''])}>
              Agregar porcentaje
            </button>
          )}
          <p className="form-page-hint">
            Podés tener hasta {MAX_ALERTS}. El cálculo incluye solo lo que emitiste con Facturama y lo que importaste.
          </p>
        </section>

        {error && <div className="form-page-errors" role="alert">{error}</div>}

        <div className="form-page-actions">
          <button type="submit" className="button form-page-submit" disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </main>
  );
};

export default MonotributoAlerts;

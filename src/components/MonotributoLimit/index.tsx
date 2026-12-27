import './index.css';
import { useState } from 'react';
import { useDispatch } from 'react-redux';
import toast from '../Toast';
import {
  LAST_MONOTRIBUTO_CATEGORY,
  MONOTRIBUTO_LIMITS_SINCE,
  MonotributoCategory,
  monotributoCategories,
  monotributoLimits,
} from '../../class/Profile/types/MonotributoCategories';
import { RegisterTypes } from '../../class/Profile/types/RegisterTypes';
import { updateMonotributoCategory } from '../../requests/cuitRequests';
import { setActiveCuitAccount } from '../../store/CuitSlice';
import { isActiveCuit, useAppSelector } from '../../store/store';
import { setUserCuitAccounts } from '../../store/UserSlice';
import { formatCurrency } from '../../utils/utils';

// Compara lo facturado en los últimos 12 meses con el tope de la categoría del CUIT elegido
const MonotributoLimit = ({ amount }: { amount: number }) => {
  const dispatch = useDispatch();
  const user = useAppSelector((state) => state.user);
  const cuit = useAppSelector((state) => state.cuit);
  const [saving, setSaving] = useState(false);

  if (cuit.registerType !== RegisterTypes.MONOTRIBUTO) return null;

  const category = cuit.monotributoCategory;
  const limit = category ? monotributoLimits[category] : 0;
  const isOver = amount > limit;
  // Las notas de crédito pueden dejar el total en negativo
  const percent = limit ? Math.min(Math.max((amount / limit) * 100, 0), 100) : 0;
  const summary = `${formatCurrency(amount)} de ${formatCurrency(limit)}`;

  const saveCategory = async (value: string) => {
    setSaving(true);
    try {
      const updated = await updateMonotributoCategory({ user, id: cuit.id, category: (value || null) as MonotributoCategory | null });
      dispatch(setUserCuitAccounts({ cuitAccounts: user.cuitAccounts.map((account) => (account.id === cuit.id ? updated : account)) }));
      if (isActiveCuit(cuit.id)) dispatch(setActiveCuitAccount({ cuit: updated }));
    } catch (err: any) {
      toast.error(err.message);
    }
    setSaving(false);
  };

  return (
    <div className="monotributo-limit">
      <label className="monotributo-limit-category">
        Categoría de Monotributo
        <select value={category || ''} disabled={saving} onChange={(event) => saveCategory(event.target.value)}>
          <option value="">Sin indicar</option>
          {monotributoCategories.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      </label>
      {category ? (
        <>
          <div
            className="monotributo-limit-bar"
            role="meter"
            aria-label={`Facturado respecto del tope de la categoría ${category}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(percent)}
            aria-valuetext={summary}
          >
            <div className={isOver ? 'monotributo-limit-over' : ''} style={{ width: `${percent}%` }} />
          </div>
          <div className="monotributo-limit-detail">
            <p className="monotributo-limit-amount">{summary}</p>
            <p>Topes de ARCA vigentes desde el {MONOTRIBUTO_LIMITS_SINCE}</p>
          </div>
          {isOver && (
            <p className="monotributo-limit-warning">
              {category === LAST_MONOTRIBUTO_CATEGORY
                ? 'Superaste el tope del Monotributo. Consultá con tu contador.'
                : 'Recategorizar próximo período'}
            </p>
          )}
        </>
      ) : (
        <p>Indicá tu categoría para ver cuánto facturaste respecto del tope.</p>
      )}
    </div>
  );
};

export default MonotributoLimit;

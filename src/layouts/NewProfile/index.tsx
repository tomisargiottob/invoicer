import Button from '../../components/Button';
import DateField from '../../components/DateField';
import Input from '../../components/Input';
import React, { useState } from 'react';
import '../../components/FormPage/index.css';
import './index.css';
import { Link, useNavigate } from 'react-router-dom';
import { createCuit, getUserCuits } from '../../requests/cuitRequests';
import { useAppSelector } from '../../store/store';
import {  CuitAccountInput } from '../../store/CuitSlice';
import { useDispatch } from 'react-redux';
import { setUserCuitAccounts } from '../../store/UserSlice';
import toast from '../../components/Toast';
import { RegisterTypes } from '../../class/Profile/types/RegisterTypes';
import { MonotributoCategory, monotributoCategories } from '../../class/Profile/types/MonotributoCategories';
import { AllowedVats } from '../../class/Invoice/types/InvoiceTypes';
import { getWhatsAppUrl } from '../../utils/whatsapp';

const helpUrl = getWhatsAppUrl('¡Hola! Estoy agregando un CUIT y necesito ayuda para delegarles la facturación en ARCA.');

const NewProfile = () => {
  const navigate = useNavigate();
  const [fullname, setFullName] = useState('');
  const [cuit, setCuit] = useState('');
  const [registerType, setRegisterType] = useState('');
  const [monotributoCategory, setMonotributoCategory] = useState('');
  const [salePoint, setSalePoint] = useState('');
  const [initAct, setInitAct] = useState('');
  const [address, setAddress] = useState('');
  const staticVat = true;
  const [vat, setVat] = useState(21)

  const dispatch = useDispatch()

  const cuitChange = (value: string) => {
    if(value.length > 2 && value[2] !== '-') {
      setCuit([value.slice(0, 2), '-', value.slice(2)].join(''));
    } else if(value.length > 11 && value[11] !== '-') {
      setCuit([value.slice(0, 11), '-', value.slice(11)].join(''));
    } else {
      setCuit(value)
    }
  }

  const verifyForm = (profile: CuitAccountInput, validationErrors: string[])=> {
    if (profile.staticVat && !AllowedVats.includes(profile.vat)) {
      validationErrors.push('Elegí un porcentaje de IVA permitido por AFIP.')
    }
    if (!profile.fullname) validationErrors.push('Ingresá el nombre completo.');
    if (!RegExp(/[0-9]{2}-[0-9]+-[0-9]/g).test(profile.cuit))
      validationErrors.push('Ingresá un CUIT o CUIL válido (XX-XXXXXXXX-X).');
    if (!RegExp(/[0-9]{5}/g).test(profile.salePoint))
      validationErrors.push('El punto de venta debe tener 5 dígitos.');
    if (!profile.registerType)
      validationErrors.push('Elegí el tipo de registro.');
    if (!profile.initAct)
      validationErrors.push('Ingresá la fecha de inicio de actividades.');
  }

  const [errors, setErrors] = useState<Array<string> | null>(null);
  const user = useAppSelector((state) => state.user)
  const [needHelp, setNeedHelp] = useState(true)
  const [saving, setSaving] = useState(false)

  const createProfile = async () => {
    try {
      setErrors(null);
      const validationErrors: string[] = []
      const profile: CuitAccountInput = {
        fullname,
        cuit,
        registerType: RegisterTypes[registerType as RegisterTypes],
        ...(registerType === RegisterTypes.MONOTRIBUTO && monotributoCategory && {
          monotributoCategory: monotributoCategory as MonotributoCategory,
        }),
        salePoint,
        address,
        initAct: initAct && new Date(initAct).toISOString(),
        staticVat,
        vat,
      };
      verifyForm(profile, validationErrors)
      if(validationErrors.length) {
        setErrors(validationErrors)
        return
      }
      setSaving(true)
      await createCuit({user, cuit: profile})
      const cuits = await getUserCuits({user})
      dispatch(setUserCuitAccounts({cuitAccounts: cuits}))
      navigate('/');
      toast.success('El CUIT se agregó. Elegilo para ver cómo sigue la conexión con ARCA.');
    } catch (error: any) {
      console.log(error)
      setSaving(false)
      setErrors([error.message || 'Error desconocido, volvé a intentarlo.'])
    }
  };

  return (
    <main className="form-page">
      <div className="form-page-content">
        <button type="button" className="form-page-back" onClick={() => navigate('/')}>
          ← Volver al inicio
        </button>
        <header className="form-page-header">
          <div>
            <h1>Agregar CUIT</h1>
            <p>Cargá los datos con los que vas a facturar.</p>
          </div>
        </header>

        {needHelp ? (
          <section className="form-page-panel new-profile-help">
            <h2>Antes de empezar</h2>
            <p>
              Necesitás un punto de venta de tipo Web Services y delegarnos “Facturación Electrónica” en ARCA. En
              las <Link to="/instructions">instrucciones</Link> te contamos cómo hacerlo, paso a paso.
            </p>
            <div className="form-page-actions">
              <a className="form-page-secondary" target="_blank" rel="noreferrer" href={helpUrl}>
                Pedir ayuda por WhatsApp
              </a>
              <Button className="form-page-submit" onClick={() => setNeedHelp(false)}>
                Ya lo hice
              </Button>
            </div>
          </section>
        ) : (
          <>
            <section className="form-page-panel">
              <h2>Datos del contribuyente</h2>
              <div className="form-page-fields">
                <Input
                  label="Nombre completo"
                  containerStyle={{ gridColumn: '1 / -1' }}
                  value={fullname}
                  onChange={(event) => setFullName(event.target.value)}
                />
                <Input
                  label="CUIT / CUIL"
                  placeholder="XX-XXXXXXXX-X"
                  value={cuit}
                  onChange={(event) => cuitChange(event.target.value)}
                />
                <label className="input-container">
                  <span className="input-label">Tipo de registro</span>
                  <select
                    className="input"
                    value={registerType}
                    onChange={(event) => setRegisterType(event.target.value)}
                  >
                    <option value="" disabled>Elegí un tipo</option>
                    <option value={RegisterTypes.MONOTRIBUTO}>Monotributista</option>
                    <option value={RegisterTypes.RESPONSABLE_INSCRIPTO}>Responsable inscripto</option>
                  </select>
                </label>
                {registerType === RegisterTypes.MONOTRIBUTO && (
                  <label className="input-container">
                    <span className="input-label">Categoría de Monotributo (opcional)</span>
                    <select
                      className="input"
                      value={monotributoCategory}
                      onChange={(event) => setMonotributoCategory(event.target.value)}
                    >
                      <option value="">Sin indicar</option>
                      {monotributoCategories.map((category) => (
                        <option key={category} value={category}>{category}</option>
                      ))}
                    </select>
                  </label>
                )}
                <Input
                  label="Dirección comercial"
                  containerStyle={{ gridColumn: '1 / -1' }}
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                />
              </div>
            </section>

            <section className="form-page-panel">
              <h2>Facturación</h2>
              <div className="form-page-fields">
                <Input
                  label="Punto de venta"
                  placeholder="00001"
                  value={salePoint}
                  onChange={(event) => setSalePoint(event.target.value)}
                />
                <DateField
                  label="Inicio de actividades"
                  value={initAct}
                  onChange={setInitAct}
                />
                {registerType === RegisterTypes.RESPONSABLE_INSCRIPTO && (
                  <label className="input-container">
                    <span className="input-label">Porcentaje de IVA</span>
                    <select
                      className="input"
                      value={vat}
                      onChange={(event) => setVat(Number(event.target.value))}
                    >
                      {[...AllowedVats].sort((a, b) => b - a).map((rate) => (
                        <option key={rate} value={rate}>{rate.toLocaleString('es-AR')}%</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            </section>

            {errors && (
              <div className="form-page-errors" role="alert">
                <ul>
                  {errors.map((errorItem) => (
                    <li key={errorItem}>{errorItem}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="form-page-actions">
              <Button className="form-page-submit" onClick={createProfile} disabled={saving}>
                {saving ? 'Agregando…' : 'Agregar CUIT'}
              </Button>
            </div>
          </>
        )}
      </div>
    </main>
  );
};

export default NewProfile;

import Button from '../../components/Button';
import Input from '../../components/Input';
import React, { useState } from 'react';
import '../../components/FormPage/index.css';
import './index.css';
import { useNavigate } from 'react-router-dom';
import { createCuit, getUserCuits } from '../../requests/cuitRequests';
import { useAppSelector } from '../../store/store';
import {  CuitAccountInput } from '../../store/CuitSlice';
import { useDispatch } from 'react-redux';
import { setUserCuitAccounts } from '../../store/UserSlice';
import Toastify from 'toastify-js';
import 'toastify-js/src/toastify.css';
import FileField from '../../components/FileField';
import { RegisterTypes } from '../../class/Profile/types/RegisterTypes';
import { AllowedVats } from '../../class/Invoice/types/InvoiceTypes';

const helpUrl = 'https://api.whatsapp.com/send?phone=5493516808415&text=Hola!%20Estoy%20intentando%20agregar%20un%20CUIT%20y%20necesito%20ayuda%20para%20crear%20certificado%20y%20clave%20privada%20en%20AFIP.';

const NewProfile = () => {
  const navigate = useNavigate();
  const [fullname, setFullName] = useState('');
  const [cuit, setCuit] = useState('');
  const [registerType, setRegisterType] = useState('');
  const [salePoint, setSalePoint] = useState('');
  const [initAct, setInitAct] = useState('');
  const [address, setAddress] = useState('');
  const [certificate, setCertificate] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const [certificateName, setCertificateName] = useState('');
  const [privateKeyName, setPrivateKeyName] = useState('');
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

  const readFile = (file: File, onLoad: (content: string) => void) => {
    const fileReader = new FileReader();
    fileReader.onload = (event) => onLoad(event.target!.result as string);
    fileReader.readAsBinaryString(file);
  }

  const onImportPrivateKey = (file: File) => {
    setPrivateKeyName(file.name);
    readFile(file, setPrivateKey);
  }

  const onImportCertificate = (file: File) => {
    setCertificateName(file.name);
    readFile(file, setCertificate);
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
    if (!profile.certificate)
      validationErrors.push('Adjuntá el certificado.');
    if (!profile.privateKey)
      validationErrors.push('Adjuntá la clave privada.');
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
        salePoint,
        address,
        initAct: initAct && new Date(initAct).toISOString(),
        certificate,
        privateKey,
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
      Toastify({
        text: 'El CUIT se agregó correctamente',
        style: {
          background: 'green',
          color: 'white',
        },
        position: 'center',
        duration: 3000,
      }).showToast();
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
              Vas a necesitar generar un certificado en AFIP y darle permisos. Si querés, te ayudamos a conectarlo.
            </p>
            <div className="form-page-actions">
              <a className="form-page-secondary" target="_blank" rel="noreferrer" href={helpUrl}>
                Pedir ayuda por WhatsApp
              </a>
              <Button className="form-page-submit" onClick={() => setNeedHelp(false)}>
                Ya sé hacerlo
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
                <Input
                  label="Inicio de actividades"
                  type="date"
                  value={initAct}
                  onChange={(event) => setInitAct(event.target.value)}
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

            <section className="form-page-panel">
              <h2>Certificado de AFIP</h2>
              <div className="form-page-fields">
                <FileField label="Clave privada" fileName={privateKeyName} onFile={onImportPrivateKey} />
                <FileField label="Certificado" fileName={certificateName} onFile={onImportCertificate} />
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

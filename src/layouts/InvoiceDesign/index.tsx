import '../../components/FormPage/index.css';
import './index.css';
import { FormEvent, useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import Toastify from 'toastify-js';
import FileField from '../../components/FileField';
import Input from '../../components/Input';
import Navbar from '../../components/Navbar';
import Spinner from '../../components/Spinner/Spinner';
import { getInvoiceDesign, InvoiceDesign as Design, previewInvoiceDesign, updateInvoiceDesign } from '../../requests/cuitRequests';
import { setActiveCuitAccount, unsetCuitAccount } from '../../store/CuitSlice';
import { isActiveCuit, useAppSelector } from '../../store/store';
import { LOGO_TYPES, readLogo } from '../../utils/logo';

const emptyDesign: Design = { logo: '', tradeName: '', phone: '', email: '', website: '', grossIncome: '', footerNote: '' };

// Los límites se repiten en el backend (services/invoiceDesign.js)
const MAX_NOTE_LENGTH = 300;

const InvoiceDesign = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const user = useAppSelector((state) => state.user);
  const cuit = useAppSelector((state) => state.cuit);

  const [design, setDesign] = useState<Design | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);

  const loadDesign = async () => {
    const cuitId = cuit.id;
    setDesign(null);
    setError('');
    try {
      const response = await getInvoiceDesign({ user, id: cuitId });
      if (isActiveCuit(cuitId)) setDesign({ ...emptyDesign, ...response });
    } catch (err) {
      if (isActiveCuit(cuitId)) setError((err as Error).message);
    }
  };

  useEffect(() => {
    if (!cuit.id) {
      navigate('/');
      return;
    }
    loadDesign();
  }, [cuit.id]);

  const update = (changes: Partial<Design>) => setDesign((current) => current && { ...current, ...changes });

  const onLogo = async (file: File) => {
    const cuitId = cuit.id;
    setError('');
    try {
      const logo = await readLogo(file);
      if (isActiveCuit(cuitId)) update({ logo });
    } catch (err) {
      if (isActiveCuit(cuitId)) setError((err as Error).message);
    }
  };

  const onSave = async (event: FormEvent) => {
    event.preventDefault();
    const cuitId = cuit.id;
    setError('');
    setSaving(true);
    try {
      await updateInvoiceDesign({ user, id: cuitId, design: design! });
      Toastify({
        text: 'El diseño se guardó',
        style: { background: 'green', color: 'white' },
        position: 'center',
        duration: 3000,
      }).showToast();
    } catch (err) {
      if (isActiveCuit(cuitId)) setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const onPreview = async () => {
    const cuitId = cuit.id;
    setError('');
    setPreviewing(true);
    // Se abre antes de pedir el PDF: después, el navegador la bloquea como ventana emergente
    const tab = window.open('', '_blank');
    try {
      const url = URL.createObjectURL(await previewInvoiceDesign({ user, id: cuitId, design: design! }));
      if (tab) {
        tab.location.href = url;
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.download = 'Ejemplo de factura.pdf';
        link.click();
      }
      // Después de un momento: algunos navegadores leen el archivo más tarde
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      tab?.close();
      if (isActiveCuit(cuitId)) setError((err as Error).message);
    } finally {
      setPreviewing(false);
    }
  };

  return (
    <>
      <Navbar
        selectedProfile={cuit.id ? cuit : undefined}
        onSelectedProfile={(profile) => {
          if (profile.id === cuit.id) return;
          dispatch(unsetCuitAccount());
          dispatch(setActiveCuitAccount({ cuit: profile }));
        }}
        paymentRequired={user.paymentRequired}
      />
      <main className="form-page invoice-design">
        <form className="form-page-content" onSubmit={onSave} noValidate>
          <button type="button" className="form-page-back" onClick={() => navigate('/')}>
            ← Volver a facturas
          </button>
          <header className="form-page-header">
            <div>
              <h1>Diseño de factura</h1>
              <p>{cuit.fullname} · CUIT {cuit.cuit}</p>
            </div>
          </header>
          <p className="invoice-design-text">
            Agregá tu logo y tus datos a las facturas y notas de crédito de este CUIT. Todo es opcional. Los cambios
            también se ven al volver a descargar comprobantes que ya emitiste.
          </p>

          {!design && !error && <Spinner />}
          {!design && error && (
            <>
              <div className="form-page-errors" role="alert">{error}</div>
              <button type="button" className="form-page-back" onClick={loadDesign}>Reintentar</button>
            </>
          )}

          {design && (
            <>
              <section className="form-page-panel">
                <h2>Logo</h2>
                <div className="invoice-design-logo">
                  <FileField
                    label="Imagen PNG, JPG o WebP"
                    fileName={design.logo && 'Logo cargado'}
                    accept={LOGO_TYPES.join(',')}
                    onFile={onLogo}
                  />
                  {design.logo && (
                    <div className="invoice-design-logo-preview">
                      <img src={design.logo} alt="Tu logo" />
                      <button type="button" className="invoice-design-remove" onClick={() => update({ logo: '' })}>
                        Quitar logo
                      </button>
                    </div>
                  )}
                </div>
              </section>

              <section className="form-page-panel">
                <h2>Datos de contacto</h2>
                <div className="form-page-fields">
                  <Input
                    label="Nombre de fantasía"
                    maxLength={60}
                    value={design.tradeName}
                    onChange={(event) => update({ tradeName: event.target.value })}
                  />
                  <Input
                    label="Teléfono"
                    type="tel"
                    maxLength={40}
                    value={design.phone}
                    onChange={(event) => update({ phone: event.target.value })}
                  />
                  <Input
                    label="Correo electrónico"
                    type="email"
                    maxLength={100}
                    value={design.email}
                    onChange={(event) => update({ email: event.target.value })}
                  />
                  <Input
                    label="Sitio web o Instagram"
                    maxLength={100}
                    value={design.website}
                    onChange={(event) => update({ website: event.target.value })}
                  />
                </div>
                <p className="form-page-hint">
                  Tu razón social aparece siempre, aunque agregues un nombre de fantasía.
                </p>
              </section>

              <section className="form-page-panel">
                <h2>Ingresos Brutos</h2>
                <div className="form-page-fields">
                  <Input
                    label="Número de Ingresos Brutos"
                    maxLength={40}
                    placeholder={cuit.cuit}
                    value={design.grossIncome}
                    onChange={(event) => update({ grossIncome: event.target.value })}
                  />
                </div>
                <p className="form-page-hint">
                  Si lo dejás vacío, mostramos tu CUIT. Si no pagás Ingresos Brutos, escribí “Exento”.
                </p>
              </section>

              <section className="form-page-panel">
                <h2>Nota al pie</h2>
                <label className="input-container">
                  <span className="input-label">Texto para todos tus comprobantes</span>
                  <textarea
                    className="input invoice-design-note"
                    maxLength={MAX_NOTE_LENGTH}
                    placeholder="Por ejemplo, tu alias para transferencias o tu política de cambios"
                    value={design.footerNote}
                    onChange={(event) => update({ footerNote: event.target.value })}
                  />
                </label>
                <p className="form-page-hint">
                  {design.footerNote.length} de {MAX_NOTE_LENGTH} caracteres, en hasta 4 renglones. Los emojis no se
                  imprimen.
                </p>
              </section>

              {error && <div className="form-page-errors" role="alert">{error}</div>}

              <div className="form-page-actions">
                <button type="button" className="form-page-secondary" onClick={onPreview} disabled={previewing}>
                  {previewing ? 'Generando…' : 'Ver ejemplo'}
                </button>
                <button type="submit" className="button form-page-submit" disabled={saving}>
                  {saving ? 'Guardando…' : 'Guardar cambios'}
                </button>
              </div>
            </>
          )}
        </form>
      </main>
    </>
  );
};

export default InvoiceDesign;

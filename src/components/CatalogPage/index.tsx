import '../FormPage/index.css';
import './index.css';
import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import Button from '../Button';
import Input from '../Input';
import Navbar from '../Navbar';
import Spinner from '../Spinner/Spinner';
import toast from '../Toast';
import { Catalog, getCatalog, removeCatalogItem, saveCatalogItem } from '../../requests/catalogRequests';
import { getErrorMessage } from '../../requests/userRequest';
import { setActiveCuitAccount, unsetCuitAccount } from '../../store/CuitSlice';
import { isActiveCuit, useAppSelector } from '../../store/store';
import { matchesSearch } from '../../utils/text';

const VISIBLE_ITEMS = 50;

interface CatalogPageProps<T extends keyof Catalog, Values> {
  type: T;
  title: string;
  /** "cliente" o "producto" */
  itemName: string;
  hint: string;
  searchPlaceholder: string;
  getKeywords: (item: Catalog[T]) => string[];
  renderDetail: (item: Catalog[T]) => ReactNode;
  /** Lo que muestra el formulario. Sin elemento, uno nuevo */
  getValues: (item?: Catalog[T]) => Values;
  /** Qué hay que corregir. Vacío si está todo bien */
  validate: (values: Values) => string[];
  getData: (values: Values) => Omit<Catalog[T], 'id'>;
  renderFields: (values: Values, onChange: (changes: Partial<Values>) => void) => ReactNode;
}

// La pantalla de clientes y la de productos de un CUIT
const CatalogPage = <T extends keyof Catalog, Values>({
  type,
  title,
  itemName,
  hint,
  searchPlaceholder,
  getKeywords,
  renderDetail,
  getValues,
  validate,
  getData,
  renderFields,
}: CatalogPageProps<T, Values>) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const user = useAppSelector((state) => state.user);
  const cuit = useAppSelector((state) => state.cuit);

  const [items, setItems] = useState<Catalog[T][] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [visible, setVisible] = useState(VISIBLE_ITEMS);
  const [current, setCurrent] = useState<Catalog[T]>();
  const [values, setValues] = useState(() => getValues());
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const formDialog = useRef<HTMLDialogElement>(null);
  const removeDialog = useRef<HTMLDialogElement>(null);

  const load = async () => {
    const cuitId = cuit.id;
    setItems(null);
    setLoadError('');
    try {
      const response = await getCatalog({ user, cuit: cuitId, type });
      if (isActiveCuit(cuitId)) setItems(response);
    } catch (err) {
      if (isActiveCuit(cuitId)) setLoadError(getErrorMessage(err, `No se pudieron cargar los ${itemName}s. Volvé a intentarlo.`));
    }
  };

  useEffect(() => {
    if (!cuit.id) {
      navigate('/');
      return;
    }
    setSearch('');
    setVisible(VISIBLE_ITEMS);
    load();
  }, [cuit.id]);

  const openForm = (item?: Catalog[T]) => {
    setCurrent(item);
    setValues(getValues(item));
    setErrors([]);
    formDialog.current?.showModal();
  };

  const openRemove = (item: Catalog[T]) => {
    setCurrent(item);
    setErrors([]);
    removeDialog.current?.showModal();
  };

  const onSave = async (event: FormEvent) => {
    event.preventDefault();
    const invalid = validate(values);
    setErrors(invalid);
    if (invalid.length) return;
    setBusy(true);
    try {
      const saved = await saveCatalogItem({ user, cuit: cuit.id, type, id: current?.id, data: getData(values) });
      setItems((list) => [...(list || []).filter(({ id }) => id !== saved.id), saved]
        .sort((previous, next) => previous.name.localeCompare(next.name, 'es')));
      formDialog.current?.close();
      toast.success(`El ${itemName} se guardó`);
    } catch (err) {
      setErrors([getErrorMessage(err, `No se pudo guardar el ${itemName}. Volvé a intentarlo.`)]);
    }
    setBusy(false);
  };

  const onRemove = async () => {
    const { id } = current!;
    setErrors([]);
    setBusy(true);
    try {
      await removeCatalogItem({ user, cuit: cuit.id, type, id });
      setItems((list) => (list || []).filter((item) => item.id !== id));
      removeDialog.current?.close();
      toast.success(`El ${itemName} se eliminó`);
    } catch (err) {
      setErrors([getErrorMessage(err, `No se pudo eliminar el ${itemName}. Volvé a intentarlo.`)]);
    }
    setBusy(false);
  };

  const foundItems = (items || []).filter((item) => matchesSearch(search, getKeywords(item)));
  const errorList = errors.length > 0 && (
    <div className="form-page-errors" role="alert">
      <ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul>
    </div>
  );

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
      <main className="form-page catalog">
        <div className="form-page-content">
          <button type="button" className="form-page-back" onClick={() => navigate('/')}>
            ← Volver a facturas
          </button>
          <header className="form-page-header">
            <div>
              <h1>{title}</h1>
              <p>{cuit.fullname} · CUIT {cuit.cuit}</p>
            </div>
            {items && (
              <Button className="form-page-submit" onClick={() => openForm()}>Agregar {itemName}</Button>
            )}
          </header>

          {loadError && (
            <section className="form-page-panel catalog-load-error">
              <div className="form-page-errors" role="alert">{loadError}</div>
              <button type="button" className="form-page-secondary" onClick={load}>Volver a intentar</button>
            </section>
          )}
          {!items && !loadError && <Spinner />}

          {items && (
            <section className="form-page-panel">
              {items.length > 0 ? (
                <Input
                  label={`Buscar ${itemName}`}
                  placeholder={searchPlaceholder}
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setVisible(VISIBLE_ITEMS);
                  }}
                />
              ) : (
                <>
                  <h2>Todavía no tenés {itemName}s guardados</h2>
                  <p className="catalog-hint">{hint}</p>
                </>
              )}
              {items.length > 0 && !foundItems.length && (
                <p className="catalog-hint catalog-not-found" role="status">Ningún {itemName} coincide con tu búsqueda</p>
              )}
              {foundItems.length > 0 && (
                <ul className="catalog-list">
                  {foundItems.slice(0, visible).map((item) => (
                    <li key={item.id} className="catalog-item">
                      <div className="catalog-item-info">
                        <strong>{item.name}</strong>
                        <span>{renderDetail(item)}</span>
                      </div>
                      <button type="button" className="catalog-action" aria-label={`Editar ${item.name}`} onClick={() => openForm(item)}>
                        Editar
                      </button>
                      <button
                        type="button"
                        className="catalog-action catalog-remove"
                        aria-label={`Eliminar ${item.name}`}
                        onClick={() => openRemove(item)}
                      >
                        Eliminar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {foundItems.length > visible && (
                <button type="button" className="form-page-secondary catalog-more" onClick={() => setVisible(visible + VISIBLE_ITEMS)}>
                  Ver más
                </button>
              )}
            </section>
          )}
        </div>

        <dialog ref={formDialog} className="form-page-dialog" aria-labelledby="catalog-form-title">
          <form onSubmit={onSave} noValidate>
            <h2 id="catalog-form-title">{current ? 'Editar' : 'Agregar'} {itemName}</h2>
            <div className="form-page-fields">
              {renderFields(values, (changes) => setValues((previous) => ({ ...previous, ...changes })))}
            </div>
            {errorList}
            <div className="form-page-actions">
              <button type="button" className="form-page-secondary" onClick={() => formDialog.current?.close()}>
                Volver
              </button>
              <button type="submit" className="button form-page-submit" disabled={busy}>
                {busy ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </form>
        </dialog>

        <dialog ref={removeDialog} className="form-page-dialog" aria-labelledby="catalog-remove-title">
          <h2 id="catalog-remove-title">¿Eliminar {current?.name}?</h2>
          <p>Deja de aparecer al crear una factura. Las facturas que ya emitiste no cambian.</p>
          {errorList}
          <div className="form-page-actions">
            <button type="button" className="form-page-secondary" onClick={() => removeDialog.current?.close()}>
              Volver
            </button>
            <button type="button" className="form-page-dialog-confirm" onClick={onRemove} disabled={busy}>
              {busy ? 'Eliminando…' : `Eliminar ${itemName}`}
            </button>
          </div>
        </dialog>
      </main>
    </>
  );
};

export default CatalogPage;

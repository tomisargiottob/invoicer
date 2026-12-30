import '../../components/FormPage/index.css';
import './index.css';
import { ReactNode } from 'react';
import { faChevronDown } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useNavigate } from 'react-router-dom';
import { getWhatsAppUrl } from '../../utils/whatsapp';

const arcaUrl = 'https://www.arca.gob.ar/';
const delegateCuit = import.meta.env.VITE_ARCA_DELEGATE_CUIT?.trim();

const ExternalLink = ({ href, children }: { href: string, children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer">{children}</a>
);

const Item = ({ title, children }: { title: string, children: ReactNode }) => (
  <details className="form-page-panel instructions-item">
    <summary>
      {title}
      <FontAwesomeIcon className="instructions-chevron" icon={faChevronDown} />
    </summary>
    <div className="instructions-content">{children}</div>
  </details>
);

const Instructions = () => {
  const navigate = useNavigate();

  return (
    <main className="form-page">
      <div className="form-page-content">
        <button type="button" className="form-page-back" onClick={() => navigate('/')}>
          ← Volver al inicio
        </button>
        <header className="form-page-header">
          <div>
            <h1>Instrucciones</h1>
            <p>Todo lo que necesitás para empezar a facturar.</p>
          </div>
          <a
            className="form-page-secondary"
            href={getWhatsAppUrl('¡Hola! Necesito ayuda con Facturama.')}
            target="_blank"
            rel="noreferrer"
          >
            Pedir ayuda por WhatsApp
          </a>
        </header>

        <section className="instructions-group" aria-labelledby="instructions-start">
          <h2 id="instructions-start">Conectar tu CUIT</h2>
          <p>
            Son tres pasos y se hacen una sola vez. Necesitás clave fiscal nivel 3. No hace falta instalar nada ni
            generar certificados.
          </p>

          <Item title="1. Creá un punto de venta en ARCA">
            <p>
              Facturama necesita un punto de venta de tipo Web Services. El que usás en “Comprobantes en línea” no
              sirve: hay que crear otro.
            </p>
            <ol>
              <li>Entrá a <ExternalLink href={arcaUrl}>ARCA</ExternalLink> (ex AFIP) con tu clave fiscal.</li>
              <li>Buscá el servicio <strong>Administración de puntos de venta y domicilios</strong> y abrilo.</li>
              <li>Elegí la persona o empresa que va a facturar.</li>
              <li>Entrá a <strong>A/B/M de puntos de venta</strong> y presioná <strong>Agregar</strong>.</li>
              <li>
                Completá los datos:
                <ul>
                  <li><strong>Número:</strong> uno que no hayas usado antes.</li>
                  <li><strong>Nombre de fantasía:</strong> el que quieras, para reconocerlo.</li>
                  <li>
                    <strong>Sistema:</strong> si sos monotributista, “Factura Electrónica - Monotributo - Web
                    Services”. Si sos responsable inscripto, “RECE para aplicativo y web services”.
                  </li>
                  <li><strong>Domicilio:</strong> el que corresponda a ese punto de venta.</li>
                </ul>
              </li>
              <li>Aceptá y confirmá. Anotá el número: lo vas a usar en el paso 3.</li>
            </ol>
          </Item>

          <Item title="2. Autorizá a Facturama en ARCA">
            <p>
              Vas a delegarnos el servicio “Facturación Electrónica” para que podamos emitir las facturas que nos
              pidas. No nos das tu clave fiscal ni acceso a tus otros servicios de ARCA.
            </p>
            <ol>
              <li>Entrá a <ExternalLink href={arcaUrl}>ARCA</ExternalLink> con tu clave fiscal.</li>
              <li>Abrí <strong>Administrador de Relaciones</strong>, en el menú de arriba.</li>
              <li>Presioná <strong>Nueva Relación</strong>. No uses “Adherir Servicio”: no sirve para autorizar a otro.</li>
              <li>
                Si aparece una lista en <strong>Representado</strong>, elegí el CUIT con el que vas a facturar. Si es el
                de una empresa, no dejes elegido el tuyo.
              </li>
              <li>
                En <strong>Servicio</strong>, presioná <strong>Buscar</strong> y elegí <strong>ARCA</strong>, después{' '}
                <strong>WebServices</strong> y por último <strong>Facturación Electrónica</strong>.
              </li>
              <li>
                En <strong>Representante</strong>, presioná <strong>Buscar</strong> e ingresá{' '}
                {delegateCuit ? <>el CUIT de Facturama: <strong>{delegateCuit}</strong>.</> : (
                  <>
                    el CUIT de Facturama.{' '}
                    <ExternalLink href={getWhatsAppUrl('¡Hola! Quiero conectar mi CUIT. ¿Me pasan el CUIT de Facturama para delegarle la facturación en ARCA?')}>
                      Pedínoslo por WhatsApp
                    </ExternalLink>.
                  </>
                )}
              </li>
              <li>Revisá los datos y presioná <strong>Confirmar</strong>, en esa pantalla y en la siguiente.</li>
              <li>
                ARCA te muestra el formulario F3283/E. Es la constancia de la delegación: guardala, la vas a usar en el
                paso 3.
              </li>
            </ol>
            <p className="instructions-note">
              Podés ver a quién autorizaste cuando quieras, con la opción “Consultar” del Administrador de Relaciones.
            </p>
          </Item>

          <Item title="3. Agregá tu CUIT en Facturama">
            <ol>
              <li>En Facturama, abrí el menú de CUIT, arriba, y elegí <strong>Agregar CUIT</strong>.</li>
              <li>Completá los datos del contribuyente igual que figuran en ARCA.</li>
              <li>
                En <strong>Punto de venta</strong>, poné el número del paso 1 con 5 dígitos. Por ejemplo, si es el 3,
                escribí 00003.
              </li>
              <li>Si sos responsable inscripto, elegí el porcentaje de IVA que usás habitualmente.</li>
              <li>Presioná <strong>Agregar CUIT</strong>. Si tenés más de uno, elegilo en el inicio.</li>
              <li>
                Presioná <strong>Avisar por WhatsApp</strong> y envianos la constancia F3283/E. Con ella comprobamos que
                el CUIT es tuyo y aceptamos la delegación.
              </li>
              <li>
                Cuando te confirmemos, presioná <strong>Volver a comprobar</strong>. Si dice “Conectado a AFIP”, ya podés
                facturar.
              </li>
            </ol>
            <h3>Si ya te confirmamos y sigue sin conexión</h3>
            <ul>
              <li>ARCA puede tardar en reconocer la delegación. Volvé a comprobar más tarde.</li>
              <li>Revisá en ARCA que el servicio delegado sea “Facturación Electrónica”, dentro de WebServices.</li>
              <li>Revisá que hayas delegado desde el mismo CUIT que agregaste.</li>
            </ul>
          </Item>
        </section>

        <section className="instructions-group" aria-labelledby="instructions-integrations">
          <h2 id="instructions-integrations">Facturar tus ventas online</h2>
          <p>
            Primero conectá tu CUIT. Cada tienda o cuenta se conecta a un solo CUIT, y no se emite ninguna factura sin
            que la confirmes.
          </p>

          <Item title="Conectar Tiendanube">
            <ol>
              <li>En el inicio, elegí tu CUIT y entrá a <strong>Integraciones</strong>.</li>
              <li>Presioná <strong>Conectar Tiendanube</strong>.</li>
              <li>Ingresá a tu tienda, si te lo pide, y aceptá los permisos.</li>
              <li>Volvés a Facturama, a la pantalla <strong>Ventas</strong>, con tu tienda conectada.</li>
            </ol>
            <p>
              Si empezás la instalación desde Tiendanube, al volver te preguntamos con qué CUIT vas a facturar.
            </p>
            <h3>Pedí los datos del comprador en tu tienda</h3>
            <p>
              Así las ventas llegan con lo necesario para facturar. En el administrador de Tiendanube, entrá a{' '}
              <strong>Configuración &gt; Opciones del checkout</strong> y, en “Información del cliente”:
            </p>
            <ul>
              <li>Activá la opción para pedir el documento (DNI o CUIT).</li>
              <li>
                Si sos responsable inscripto, activá también <strong>Permitir elegir factura A</strong>.
              </li>
            </ul>
            <p className="instructions-note">
              Tiendanube no nos informa la condición frente al IVA. Si el comprador dejó un CUIT, la vas a tener que
              elegir vos antes de emitir la factura.
            </p>
          </Item>

          <Item title="Conectar Mercado Libre">
            <p className="instructions-note">
              <strong>Antes de empezar:</strong> si usás el Facturador de Mercado Libre, desactivá la emisión
              automática. Si no, una venta puede quedar facturada dos veces.
            </p>
            <ol>
              <li>
                En tu navegador, ingresá a Mercado Libre con el usuario principal de la cuenta que vende. Con un
                usuario colaborador no funciona.
              </li>
              <li>En el inicio de Facturama, elegí tu CUIT y entrá a <strong>Integraciones</strong>.</li>
              <li>Presioná <strong>Conectar Mercado Libre</strong> y aceptá los permisos.</li>
              <li>Volvés a Facturama, a la pantalla <strong>Ventas</strong>, con tu cuenta conectada.</li>
            </ol>
            <h3>Qué incluye cada factura</h3>
            <ul>
              <li>Las compras con carrito van en una sola factura.</li>
              <li>Se factura el precio que pagó el comprador, más el envío si lo pagó él.</li>
              <li>Los cargos por vender no se descuentan: esos te los factura Mercado Libre a vos.</li>
            </ul>
            <p>La cuenta tiene que ser de Mercado Libre Argentina.</p>
          </Item>

          <Item title="Conectar Mercado Pago">
            <ol>
              <li>En tu navegador, ingresá a Mercado Pago con la cuenta en la que cobrás.</li>
              <li>En el inicio de Facturama, elegí tu CUIT y entrá a <strong>Integraciones</strong>.</li>
              <li>Presioná <strong>Conectar Mercado Pago</strong> y aceptá los permisos.</li>
              <li>Volvés a Facturama, a la pantalla <strong>Ventas</strong>, con tu cuenta conectada.</li>
            </ol>
            <h3>Qué cobros aparecen</h3>
            <ul>
              <li>Los que hacés con QR, Point y links de pago.</li>
              <li>
                Las transferencias que recibís, solo si activás <strong>Incluir transferencias recibidas</strong> en
                Integraciones. Como no todas son ventas, las marcás una por una.
              </li>
              <li>
                Las ventas de Mercado Libre no aparecen acá: conectá Mercado Libre para facturarlas con sus productos.
              </li>
            </ul>
            <h3>Qué incluye cada factura</h3>
            <ul>
              <li>Se factura el importe del cobro. Los cargos de Mercado Pago no se descuentan: esos te los factura Mercado Pago a vos.</li>
              <li>
                Si Mercado Pago no nos informa quién pagó, la factura va a <strong>Consumidor Final</strong>. Desde
                $10.000.000, ARCA pide identificar al comprador.
              </li>
            </ul>
            <p className="instructions-note">
              Si también vendés por Tiendanube, conectá tu tienda con el mismo CUIT. Así una venta que te pagaron con
              Mercado Pago aparece una sola vez.
            </p>
            <p>La cuenta tiene que ser de Mercado Pago Argentina.</p>
          </Item>

          <Item title="Facturar las ventas">
            <ol>
              <li>En el inicio, elegí tu CUIT y entrá a <strong>Ventas</strong>. Vas a ver las ventas pagadas.</li>
              <li>Elegí el período: 7, 30 o 90 días.</li>
              <li>
                Marcá las ventas que quieras facturar y presioná <strong>Facturar seleccionadas</strong>.
              </li>
              <li>Revisá el total y presioná <strong>Emitir</strong>. No salgas de la pantalla hasta que terminen.</li>
            </ol>
            <p>
              Las facturas llevan la fecha del día en que las emitís. Una vez emitidas, solo se anulan con una nota de
              crédito.
            </p>
            <h3>Si no podés marcar una venta</h3>
            <p>
              Falta algún dato o hay algo para revisar: debajo del nombre te decimos qué. Presioná{' '}
              <strong>Facturar</strong> en esa venta para completarlo y emitir la factura.
            </p>
            <h3>Qué significa cada estado</h3>
            <ul>
              <li><strong>Sin facturar:</strong> todavía no tiene factura de Facturama.</li>
              <li><strong>Facturada:</strong> la factura ya está emitida.</li>
              <li><strong>Rechazada:</strong> no se emitió. Vas a ver el motivo y podés volver a facturarla.</li>
              <li>
                <strong>En verificación:</strong> se cortó la conexión y no sabemos si se emitió. Presioná{' '}
                <strong>Verificar</strong>.
              </li>
              <li><strong>Facturada con otro CUIT:</strong> la emitiste cuando la cuenta estaba conectada a otro CUIT.</li>
            </ul>
            <p className="instructions-note">
              Facturama no carga las facturas en Tiendanube ni en Mercado Libre. Para hacérsela llegar al comprador,
              abrila con <strong>Ver factura</strong>.
            </p>
          </Item>

          <Item title="Cambiar de CUIT o desconectar una cuenta">
            <p>
              En <strong>Integraciones</strong>, presioná <strong>Desconectar</strong> al lado de la cuenta. Dejás de
              ver sus ventas, pero las facturas que ya emitiste se conservan.
            </p>
            <p>Para usarla con otro CUIT, desconectala primero y después conectala desde el CUIT nuevo.</p>
            <p>Si te decimos que el canal ya no autoriza la conexión, volvé a conectar la cuenta desde ahí mismo.</p>
          </Item>
        </section>

        <section className="instructions-group" aria-labelledby="instructions-questions">
          <h2 id="instructions-questions">Preguntas frecuentes</h2>

          <Item title="Venció mi certificado de ARCA. ¿Qué hago?">
            <p>
              No hace falta renovarlo ni borrar el CUIT. Podés pasarlo a delegación y se conservan tus facturas, los
              importes que cargaste y tus integraciones.
            </p>
            <ol>
              <li>
                En el inicio, elegí tu CUIT y presioná <strong>Pasar a delegación</strong>. El botón aparece cuando no
                podemos conectarlo con ARCA.
              </li>
              <li>Autorizá a Facturama en ARCA, como explica el paso 2 de “Conectar tu CUIT”. Tu punto de venta sigue siendo el mismo.</li>
              <li>Presioná <strong>Avisar por WhatsApp</strong> y envianos la constancia F3283/E.</li>
              <li>Cuando te confirmemos, presioná <strong>Volver a comprobar</strong>.</li>
            </ol>
          </Item>

          <Item title="¿Cómo cambio el punto de venta o la dirección de un CUIT?">
            <ol>
              <li>En el inicio, elegí tu CUIT y presioná el lápiz al lado del nombre (<strong>Editar datos</strong>).</li>
              <li>Cambiá lo que necesites y presioná <strong>Guardar cambios</strong>.</li>
            </ol>
            <p>
              Los comprobantes que ya emitiste conservan los datos anteriores. Si cambiás el punto de venta, el nuevo
              también tiene que ser de tipo Web Services. El número de CUIT no se puede cambiar.
            </p>
          </Item>

          <Item title="¿Cómo creo muchas facturas juntas?">
            <ol>
              <li>En el inicio, elegí tu CUIT y entrá a <strong>Carga masiva</strong>.</li>
              <li>Descargá la planilla y completala. Cada fila es una factura.</li>
              <li>Subila, revisá el total y presioná <strong>Crear facturas</strong>.</li>
            </ol>
            <p>
              En esa pantalla te explicamos qué va en cada columna. Las facturas se emiten de a una, aunque cierres la página: el
              avance y los errores se ven en el inicio.
            </p>
          </Item>

          <Item title="¿Cómo cargo lo que facturé por otro medio?">
            <p>
              ARCA no nos informa lo que facturaste antes de usar Facturama. Si querés verlo en el total de los
              últimos 12 meses, podés sumarlo:
            </p>
            <ol>
              <li>En el inicio, elegí tu CUIT y presioná <strong>Importar facturación</strong>.</li>
              <li>Descargá la planilla y agregá una fila con fecha e importe por cada monto.</li>
              <li>Subila y presioná <strong>Importar facturación</strong>.</li>
            </ol>
            <p>Se cuentan solo los últimos 12 meses.</p>
          </Item>

          <Item title="¿Por qué ARCA rechaza la fecha de una factura?">
            <p>
              Las facturas tienen que ir en orden: no se puede emitir una con fecha anterior a la última del mismo tipo y
              punto de venta. Por ejemplo, si la última es del 21/01/2026, la siguiente tiene que ser de ese día o
              posterior.
            </p>
          </Item>
        </section>
      </div>
    </main>
  );
};

export default Instructions;

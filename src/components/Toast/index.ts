import Toastify from 'toastify-js';
import 'toastify-js/src/toastify.css';
import './index.css';
import {
  faCircleCheck,
  faCircleExclamation,
  faSpinner,
  faTriangleExclamation,
  faXmark,
  IconDefinition,
} from '@fortawesome/free-solid-svg-icons';

type ToastType = 'success' | 'error' | 'warning' | 'loading';

const icons: Record<ToastType, IconDefinition> = {
  success: faCircleCheck,
  error: faCircleExclamation,
  warning: faTriangleExclamation,
  loading: faSpinner,
};

// Los errores quedan más tiempo, para llegar a leerlos. "loading" no se cierra solo
const durations: Record<ToastType, number> = {
  success: 5000,
  error: 8000,
  warning: 8000,
  loading: 0,
};

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

const createIcon = ({ icon: [width, height, , , path] }: IconDefinition) => {
  const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('aria-hidden', 'true');
  ([] as string[]).concat(path).forEach((d) => {
    const pathElement = document.createElementNS(SVG_NAMESPACE, 'path');
    pathElement.setAttribute('d', d);
    svg.appendChild(pathElement);
  });
  return svg;
};

// Devuelve la función que cierra la notificación
const showToast = (type: ToastType, text: string) => {
  const content = document.createElement('div');
  content.className = 'app-toast-content';
  if (type === 'error') content.setAttribute('role', 'alert');

  const icon = document.createElement('span');
  icon.className = 'app-toast-icon';
  icon.appendChild(createIcon(icons[type]));

  const message = document.createElement('span');
  message.className = 'app-toast-text';
  message.textContent = text;

  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'app-toast-close';
  closeButton.setAttribute('aria-label', 'Cerrar notificación');
  closeButton.appendChild(createIcon(faXmark));

  content.append(icon, message, closeButton);

  // Abajo, para no tapar el selector de CUIT de la barra
  const toast = Toastify({
    node: content,
    className: `app-toast app-toast-${type}`,
    gravity: 'bottom',
    position: 'center',
    duration: durations[type],
  });
  const close = () => toast.hideToast();
  closeButton.addEventListener('click', close);
  toast.showToast();
  return close;
};

const toast = {
  success: (text: string) => showToast('success', text),
  error: (text: string) => showToast('error', text),
  warning: (text: string) => showToast('warning', text),
  loading: (text: string) => showToast('loading', text),
};

export default toast;

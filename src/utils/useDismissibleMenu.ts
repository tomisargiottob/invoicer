import { FocusEvent, RefObject, useEffect } from 'react';

// Cierra un menú abierto con Escape, con un clic afuera o al salir de él con Tab.
// container tiene el botón y el menú, y recibe el onBlur que devuelve
const useDismissibleMenu = ({ isOpen, container, trigger, onClose }: {
  isOpen: boolean;
  container: RefObject<HTMLElement>;
  trigger: RefObject<HTMLElement>;
  onClose: () => void;
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      onClose();
      trigger.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  return (event: FocusEvent<HTMLElement>) => {
    if (isOpen && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) onClose();
  };
};

export default useDismissibleMenu;

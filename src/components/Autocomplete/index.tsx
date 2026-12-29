import '../Input/index.css';
import './index.css';
import { CSSProperties, useState } from 'react';
import { AutoComplete } from 'antd';
import { matchesSearch } from '../../utils/text';

export interface AutocompleteOption {
  id: string;
  label: string;
  /** Distingue a dos opciones con el mismo nombre. También se puede buscar por este texto */
  detail: string;
}

interface AutocompleteProps {
  label: string;
  value: string;
  options: AutocompleteOption[];
  /** Al escribir. Se puede dejar un texto que no está en la lista */
  onChange: (value: string) => void;
  /** Al elegir una opción */
  onSelect: (id: string) => void;
  placeholder?: string;
  disabled?: boolean;
  containerStyle?: CSSProperties;
}

const Autocomplete = ({ label, value, options, onChange, onSelect, placeholder, disabled, containerStyle }: AutocompleteProps) => {
  // Con un texto que ya estaba, la lista se abre entera: así se puede cambiar lo elegido
  const [typing, setTyping] = useState(false);
  const visibleOptions = typing
    ? options.filter((option) => matchesSearch(value, [option.label, option.detail]))
    : options;

  return (
    <label className="input-container" style={containerStyle}>
      <span className="input-label">{label}</span>
      <AutoComplete
        className="autocomplete"
        popupClassName="autocomplete-options"
        value={value}
        disabled={disabled}
        filterOption={false}
        defaultActiveFirstOption={false}
        // El valor de la opción es el id: puede haber dos con el mismo nombre
        options={visibleOptions.map((option) => ({
          value: option.id,
          label: (
            <span className="autocomplete-option">
              <span>{option.label}</span>
              <span className="autocomplete-detail">{option.detail}</span>
            </span>
          ),
        }))}
        onSearch={(text) => {
          setTyping(true);
          onChange(text);
        }}
        onSelect={(id: string) => {
          setTyping(false);
          onSelect(id);
        }}
        // No al salir: la lista se volvería a mostrar entera mientras se cierra
        onFocus={() => setTyping(false)}
      >
        <input type="text" className="input" placeholder={placeholder} />
      </AutoComplete>
    </label>
  );
};

export default Autocomplete;

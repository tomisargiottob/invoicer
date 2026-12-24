import './index.css';
import { ChangeEventHandler, CSSProperties } from 'react';

interface InputProps {
  label?: string;
  containerStyle?: CSSProperties;
  inputStyle?: CSSProperties;
  value?: string;
  onChange?: ChangeEventHandler<HTMLInputElement>;
  type?: string;
  placeholder?: string;
  step?: number
  readOnly?: boolean
  disabled?: boolean
}

const Input = ({
  label,
  containerStyle,
  inputStyle,
  value,
  onChange,
  type = 'text',
  placeholder,
  step,
  readOnly,
  disabled
}: InputProps) => {
  return (
    <label className="input-container" style={containerStyle}>
      {label && <span className="input-label">{label}</span>}
      <input
        style={inputStyle}
        type={type}
        className="input"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        step={step}
        readOnly={readOnly}
        disabled={disabled}
      />
    </label>
  );
};

export default Input;

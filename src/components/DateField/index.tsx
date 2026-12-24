import '../Input/index.css';
import './index.css';
import { CSSProperties, FormEvent } from 'react';
import { DatePicker } from 'antd';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import 'dayjs/locale/es';

dayjs.extend(customParseFormat);

interface DateFieldProps {
  label: string;
  /** yyyy-MM-dd, igual que un input nativo. Vacío si no hay fecha */
  value: string;
  onChange: (value: string) => void;
  containerStyle?: CSSProperties;
}

// El primero es el que se muestra; los otros permiten escribir la fecha sin ceros
const formats = ['DD/MM/YYYY', 'D/M/YYYY', 'DD/M/YYYY', 'D/MM/YYYY'];

const DateField = ({ label, value, onChange, containerStyle }: DateFieldProps) => {
  // DatePicker descarta lo escrito si se sale sin Enter: se guarda apenas es una fecha válida
  const onInput = (event: FormEvent<HTMLLabelElement>) => {
    const date = dayjs((event.target as HTMLInputElement).value, formats, true);
    if (date.isValid()) onChange(date.format('YYYY-MM-DD'));
  };

  return (
    <label className="input-container" style={containerStyle} onInput={onInput}>
      <span className="input-label">{label}</span>
      <DatePicker
        className="input date-field"
        format={formats}
        placeholder="dd/mm/aaaa"
        allowClear={false}
        value={value ? dayjs(value) : null}
        onChange={(date) => date && onChange(date.format('YYYY-MM-DD'))}
      />
    </label>
  );
};

export default DateField;

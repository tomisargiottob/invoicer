import './index.css';
import Dropzone from 'react-dropzone';

interface FileFieldProps {
  label: string;
  fileName: string;
  accept?: string;
  onFile: (file: File) => void;
}

const FileField = ({ label, fileName, accept, onFile }: FileFieldProps) => (
  <Dropzone multiple={false} onDrop={(files: File[]) => files[0] && onFile(files[0])}>
    {({ getRootProps, getInputProps, isDragActive }) => (
      <div className="file-field">
        <span className="input-label">{label}</span>
        <input {...getInputProps({ accept })} />
        <button
          {...getRootProps({ role: 'button' })}
          type="button"
          className={`${isDragActive ? 'is-active' : ''} ${fileName ? 'is-loaded' : ''}`}
          aria-label={`${label}: ${fileName || 'elegir archivo'}`}
        >
          {fileName ? <>✓ {fileName}<small>Tocá para cambiarlo</small></>
            : isDragActive ? 'Soltá el archivo'
            : <>Elegir archivo<small>o arrastralo acá</small></>}
        </button>
      </div>
    )}
  </Dropzone>
);

export default FileField;

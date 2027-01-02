import type { CuitOverview } from '../../requests/cuitRequests';
import { getProblems, Light, Problem } from './status';

export type OpenCuit = (cuit: CuitOverview, target?: Pick<Problem, 'invoicesStatus' | 'path'>) => void;

export const StatusCell = ({ light, label }: { light?: Light; label: string }) => (
  <td data-label="Estado">
    <span className="overview-status">
      <span className={`overview-dot ${light ? `overview-light-${light}` : ''}`} aria-hidden="true" />
      {label}
    </span>
  </td>
);

// El nombre abre el CUIT. Debajo va lo que haya para revisar
export const CuitCell = ({ cuit, onOpen }: { cuit: CuitOverview; onOpen: OpenCuit }) => {
  const problems = getProblems(cuit);
  return (
    <th scope="row">
      <button type="button" className="overview-cuit" onClick={() => onOpen(cuit)}>{cuit.fullname}</button>
      <span className="overview-detail">{cuit.cuit}</span>
      {problems.length > 0 && (
        <span className="overview-problems">
          {problems.map(({ level, label, invoicesStatus, path }) => (invoicesStatus || path ? (
            <button
              key={label}
              type="button"
              className={`overview-label overview-label-${level}`}
              aria-label={`${label} de ${cuit.fullname}, ver`}
              onClick={() => onOpen(cuit, { invoicesStatus, path })}
            >
              {label} →
            </button>
          ) : (
            <span key={label} className={`overview-label overview-label-${level}`}>{label}</span>
          )))}
        </span>
      )}
    </th>
  );
};

interface ActionCellProps {
  cuit: CuitOverview;
  /** Abre WhatsApp. Sin él, la acción es ver el CUIT */
  contact?: { label: string; url: string };
  onOpen: OpenCuit;
}

export const ActionCell = ({ cuit, contact, onOpen }: ActionCellProps) => (
  <td className="overview-action">
    {contact ? (
      <a
        className="overview-contact"
        href={contact.url}
        target="_blank"
        rel="noreferrer"
        aria-label={`${contact.label} a ${cuit.fullname} por WhatsApp`}
      >
        {contact.label}
      </a>
    ) : (
      <button type="button" className="overview-link" aria-label={`Ver ${cuit.fullname}`} onClick={() => onOpen(cuit)}>Ver</button>
    )}
  </td>
);

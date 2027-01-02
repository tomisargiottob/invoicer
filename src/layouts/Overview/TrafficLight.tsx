import type { Light } from './status';

export interface LightOption {
  light: Light;
  count: number;
  title: string;
  description: string;
}

interface TrafficLightProps {
  options: LightOption[];
  /** El estado que se está mostrando en la tabla. Sin él, se muestran todos */
  selected?: Light;
  onSelect: (light?: Light) => void;
}

const TrafficLight = ({ options, selected, onSelect }: TrafficLightProps) => (
  <div className="overview-lights" role="group" aria-label="Filtrar por estado">
    {options.map(({ light, count, title, description }) => (
      <button
        key={light}
        type="button"
        className="overview-light"
        aria-pressed={selected === light}
        disabled={!count}
        onClick={() => onSelect(selected === light ? undefined : light)}
      >
        <span className={`overview-light-count overview-light-${light}`}>{count}</span>
        <span>
          <span className="overview-light-title">{title}</span>
          <span className="overview-light-description">{description}</span>
        </span>
      </button>
    ))}
  </div>
);

export default TrafficLight;

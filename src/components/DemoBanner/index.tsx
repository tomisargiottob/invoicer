import './index.css';
import { accountLabel, demoProfile, demoProfiles, goToAccount, leaveDemo } from '../../demo/session';

// Arriba de todas las pantallas de la cuenta de ejemplo
const DemoBanner = () => {
  if (!demoProfile) return null;
  const { suggestion, mobileSuggestion } = demoProfiles[demoProfile];

  return (
    <aside className="demo-banner" aria-label="Cuenta de ejemplo">
      <p>
        <strong>Cuenta de ejemplo: nada se envía a ARCA.</strong>{' '}
        <span className="demo-banner-suggestion">{suggestion}</span>
        <span className="demo-banner-suggestion-mobile">{mobileSuggestion}</span>
      </p>
      <div className="demo-banner-actions">
        <button type="button" className="demo-banner-change" onClick={() => leaveDemo('/demo')}>Cambiar de perfil</button>
        <button type="button" className="demo-banner-account" onClick={goToAccount}>{accountLabel}</button>
      </div>
    </aside>
  );
};

export default DemoBanner;

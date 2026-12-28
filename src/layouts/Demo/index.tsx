import './index.css';
import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import AuthLayout from '../../components/AuthLayout';
import Spinner from '../../components/Spinner/Spinner';
import { accountLabel, demoProfiles, DemoProfile, getProfileBySlug, goToAccount, startDemo } from '../../demo/session';

const Demo = () => {
  const [params] = useSearchParams();
  // La landing enlaza directo a un perfil
  const requested = getProfileBySlug(params.get('perfil'));

  useEffect(() => {
    if (requested) startDemo(requested, { replace: true });
  }, [requested]);

  if (requested) return <Spinner />;

  return (
    <AuthLayout
      title="¿Cómo vas a usar Facturama?"
      subtitle="Te mostramos una cuenta de ejemplo parecida a la tuya. Podés facturar de prueba: nada se envía a ARCA."
      footer={<button type="button" className="demo-account" onClick={goToAccount}>{accountLabel}</button>}
    >
      <ul className="demo-profiles">
        {(Object.keys(demoProfiles) as DemoProfile[]).map((profile) => (
          <li key={profile}>
            <button type="button" className="demo-profile" onClick={() => startDemo(profile)}>
              <strong>{demoProfiles[profile].title}</strong>
              <span>{demoProfiles[profile].description}</span>
            </button>
          </li>
        ))}
      </ul>
    </AuthLayout>
  );
};

export default Demo;

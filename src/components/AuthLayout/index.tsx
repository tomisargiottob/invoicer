import React, { ReactNode } from "react";
import { ConfigProvider } from "antd";
import { supportUrl } from "../../utils/whatsapp";
import "./index.css";

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

const features = [
  "Emití facturas electrónicas conectadas con AFIP",
  "Cargá muchas facturas a la vez desde Excel",
  "Administrá varios CUITs desde una sola cuenta",
];

function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <ConfigProvider theme={{ token: { colorPrimary: "#0D658B", borderRadius: 8, fontFamily: "Montserrat, sans-serif" } }}>
      <div className="auth">
        <aside className="auth-brand">
          <img src="Facturama-white-complete.png" alt="Facturama" />
          <h2>Facturar, sin vueltas.</h2>
          <ul>
            {features.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
        </aside>
        <main className="auth-main">
          <div className="auth-card">
            <h1>{title}</h1>
            <p className="auth-subtitle">{subtitle}</p>
            {children}
            <p className="auth-footer">{footer}</p>
            <p className="auth-footer auth-support">
              ¿Necesitás ayuda? <a href={supportUrl} target="_blank" rel="noreferrer">Escribinos por WhatsApp</a>
            </p>
          </div>
        </main>
      </div>
    </ConfigProvider>
  );
}

export default AuthLayout;

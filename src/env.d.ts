/// <reference types="vite/client" />
interface ImportMetaEnv {
    readonly VITE_APP_API_URL: string
    // CUIT de Facturama al que los clientes le delegan "Facturación Electrónica" en ARCA
    readonly VITE_ARCA_DELEGATE_CUIT?: string
  }
  
  interface ImportMeta {
    readonly env: ImportMetaEnv
  }

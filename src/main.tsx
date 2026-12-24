import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ConfigProvider } from 'antd'
import esES from 'antd/locale/es_ES'
import './index.css'
import 'toastify-js/src/toastify.css';
import { store } from './store/store'
import { Provider } from 'react-redux'
//@ts-ignore
import { WhatsAppWidget } from 'react-whatsapp-widget';
import 'react-whatsapp-widget/dist/index.css';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <Provider store={store}>
      <ConfigProvider locale={esES}>
        <App />
      </ConfigProvider>
    </Provider>
    <WhatsAppWidget 
      companyName="Facturama" 
      phoneNumber="5493516808415" 
      message='Hola! 👋🏼 Bienvenido a Facturama! ¿Cómo te podemos ayudar?' 
      replyTimeText="En linea" 
      inputPlaceHolder="Escribe un mensaje"
      sendButtonText="Enviar"
    />
  </React.StrictMode>,
)

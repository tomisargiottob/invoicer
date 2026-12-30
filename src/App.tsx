import EditExistInvoice from './layouts/EditExistInvoice';
import EditProfile from './layouts/EditProfile';
import Home from './layouts/Home';
import ImportInvoices from './layouts/ImportInvoices';
import ImportBalance from './layouts/MasivaBalance';
import NewInvoice from './layouts/NewInvoice';
import NewProfile from './layouts/NewProfile';
import Profile from './layouts/Profile';
import ViewBalance from './layouts/ViewBalance';
import ViewInvoice from './layouts/ViewInvoice';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import './App.css';
import React from 'react'
import PrivateRoute from './components/PrivateRoute/PrivateRoute';
import Login from './layouts/Login/Login';
import Register from './layouts/Register/Register';
import Instructions from './layouts/Instructions';
import DemoBanner from './components/DemoBanner';
import Demo from './layouts/Demo';
import IntegrationCallback from './layouts/IntegrationCallback';
import Integrations from './layouts/Integrations';
import InvoiceDesign from './layouts/InvoiceDesign';
import MonotributoAlerts from './layouts/MonotributoAlerts';
import Overview from './layouts/Overview';
import RecurringInvoices from './layouts/RecurringInvoices';
import RecurringForm from './layouts/RecurringInvoices/RecurringForm';
import Sales from './layouts/Sales';
import Customers from './layouts/Customers';
import Products from './layouts/Products';

export default function App() {
  return (
    <Router>
      <DemoBanner />
      <Routes>
        <Route path="/login" element={<Login/>}></Route>
        <Route path="/register" element={<Register/>}></Route>
        <Route path="/demo" element={<Demo />} />
        <Route path="/" element={<PrivateRoute><Home /></PrivateRoute>} />
        <Route path="/newProfile" element={<PrivateRoute><NewProfile /></PrivateRoute>} />
        <Route path="/editProfile" element={<PrivateRoute><EditProfile /></PrivateRoute>} />
        <Route path="/profile" element={<PrivateRoute><Profile /></PrivateRoute>} />
        <Route path="/newInvoice" element={<PrivateRoute><NewInvoice /></PrivateRoute>} />
        <Route path="/importInvoices" element={<PrivateRoute><ImportInvoices /></PrivateRoute>} />
        <Route path="/viewInvoice" element={<PrivateRoute><ViewInvoice /></PrivateRoute>} />
        <Route path="/importBalance" element={<PrivateRoute><ImportBalance /></PrivateRoute>} />
        <Route path="/editInvoice" element={<PrivateRoute><EditExistInvoice /></PrivateRoute>} />
        <Route path="/viewBalance" element={<PrivateRoute><ViewBalance /></PrivateRoute>} />
        <Route path="/integrations" element={<PrivateRoute><Integrations /></PrivateRoute>} />
        <Route path="/invoiceDesign" element={<PrivateRoute><InvoiceDesign /></PrivateRoute>} />
        <Route path="/monotributoAlerts" element={<PrivateRoute><MonotributoAlerts /></PrivateRoute>} />
        <Route path="/overview" element={<PrivateRoute><Overview /></PrivateRoute>} />
        <Route path="/recurringInvoices" element={<PrivateRoute><RecurringInvoices /></PrivateRoute>} />
        <Route path="/recurringInvoices/edit" element={<PrivateRoute><RecurringForm /></PrivateRoute>} />
        <Route path="/sales" element={<PrivateRoute><Sales /></PrivateRoute>} />
        <Route path="/customers" element={<PrivateRoute><Customers /></PrivateRoute>} />
        <Route path="/products" element={<PrivateRoute><Products /></PrivateRoute>} />
        <Route path="/tiendanube/callback" element={<PrivateRoute><IntegrationCallback channel="tiendanube" /></PrivateRoute>} />
        <Route path="/mercadolibre/callback" element={<PrivateRoute><IntegrationCallback channel="mercadolibre" /></PrivateRoute>} />
        <Route path="/mercadopago/callback" element={<PrivateRoute><IntegrationCallback channel="mercadopago" /></PrivateRoute>} />
        <Route path="/instructions" element={<Instructions />} />
      </Routes>
    </Router>
  );
}

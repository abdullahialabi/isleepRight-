import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import OwnersApp from './OwnersApp.jsx';
import './styles.css';

const isOwnersPortal = window.location.hostname === 'owners.isleepright.com';
createRoot(document.getElementById('root')).render(
  <React.StrictMode>{isOwnersPortal ? <OwnersApp /> : <App />}</React.StrictMode>
);

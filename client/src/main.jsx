import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { initLanguage } from '@/lib/i18n';
import { initCurrency } from '@/lib/currency';
import './styles/globals.css';

// Load the saved language first, so the very first screen is already translated.
initCurrency();
initLanguage().finally(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
});

import { create } from 'zustand';

// language: the interface language code.
// currency: the currency amounts are DISPLAYED in; null means "the business's own currency".
// rates: live exchange rates per 1 USD, loaded only when a different currency is chosen.
// version: goes up whenever language, currency or rates change. App.jsx uses it as a key
//   so every screen redraws with the new text and amounts.
export const useLocaleStore = create(() => ({
  language: 'en',
  currency: null,
  rates: null,
  ratesUpdatedAt: null,
  ratesStatus: 'idle', // idle | loading | ready | error
  version: 0,
}));

export const bumpLocale = (patch = {}) => useLocaleStore.setState((state) => ({ ...patch, version: state.version + 1 }));

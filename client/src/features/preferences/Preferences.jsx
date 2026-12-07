import { useState } from 'react';
import { useLocaleStore } from '@/store/localeStore';
import SelectField from '@/components/common/SelectField';
import { LANGUAGES } from '@/lib/languages';
import { currentLanguage, setLanguage, t } from '@/lib/i18n';
import { DISPLAY_CURRENCIES, baseCurrency, currencyName, setDisplayCurrency, displayCurrency } from '@/lib/currency';

// Language and "show amounts in", on the Account and Settings pages. Both are saved on this
// device, so each person (owner or staff) can have their own.
export default function Preferences() {
  const ratesStatus = useLocaleStore((state) => state.ratesStatus);
  const ratesUpdatedAt = useLocaleStore((state) => state.ratesUpdatedAt);
  const chosen = useLocaleStore((state) => state.currency);
  const [busy, setBusy] = useState(false);

  const base = baseCurrency();
  const shown = displayCurrency();
  const options = [...new Set([base, ...DISPLAY_CURRENCIES])];

  const changeCurrency = async (event) => {
    setBusy(true);
    await setDisplayCurrency(event.target.value === base ? null : event.target.value);
    setBusy(false);
  };

  return (
    <section className="rounded-xl border bg-card p-6 shadow-card" aria-labelledby="prefs-heading">
      <h2 id="prefs-heading" className="font-heading text-lg font-bold">
        {t('Language and currency')}
      </h2>
      <div className="mt-4 grid gap-5 sm:grid-cols-2">
        <SelectField label={t('Language')} value={currentLanguage()} onChange={(event) => setLanguage(event.target.value)}>
          {LANGUAGES.map((language) => (
            <option key={language.code} value={language.code}>
              {language.native}
              {language.native !== language.name ? ` (${language.name})` : ''}
            </option>
          ))}
        </SelectField>

        <SelectField
          label={t('Show amounts in')}
          value={chosen || base}
          onChange={changeCurrency}
          disabled={busy}
          hint={t('Your business keeps its books in {{currency}}.', { currency: base })}
        >
          {options.map((code) => (
            <option key={code} value={code}>
              {code} - {currencyName(code)}
            </option>
          ))}
        </SelectField>
      </div>

      <div aria-live="polite" className="mt-4 text-sm text-muted-foreground">
        {chosen && chosen !== base && ratesStatus === 'loading' && <p>{t('Loading the latest exchange rates...')}</p>}
        {chosen && chosen !== base && ratesStatus === 'error' && (
          <p className="text-danger">{t('Could not get exchange rates, so amounts are shown in {{currency}} for now.', { currency: base })}</p>
        )}
        {shown !== base && (
          <p>
            {t('Amounts are converted from {{from}} to {{to}} at a live exchange rate (updated {{time}}). Prices you type, invoices and your records stay in {{from}}.', {
              from: base,
              to: shown,
              time: ratesUpdatedAt ? new Date(ratesUpdatedAt).toLocaleString() : '',
            })}
          </p>
        )}
      </div>
    </section>
  );
}

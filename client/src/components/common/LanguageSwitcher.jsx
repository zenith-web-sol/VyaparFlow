import { useState } from 'react';
import { Globe } from 'lucide-react';
import { LANGUAGES } from '@/lib/languages';
import { currentLanguage, setLanguage, t } from '@/lib/i18n';

// A compact language menu for the top bar and the login pages. It is a real <select>,
// so it works with keyboard, screen readers and phone pickers. On small screens only
// the globe shows.
export default function LanguageSwitcher({ className = '' }) {
  const [busy, setBusy] = useState(false);
  const value = currentLanguage();

  const change = async (event) => {
    setBusy(true);
    await setLanguage(event.target.value);
    setBusy(false);
  };

  return (
    <label className={`relative inline-flex h-11 items-center ${className}`}>
      <Globe size={18} aria-hidden="true" className="pointer-events-none absolute start-[13px] text-muted-foreground" />
      <select
        value={value}
        onChange={change}
        disabled={busy}
        aria-label={t('Language')}
        className="h-11 w-11 cursor-pointer appearance-none rounded-md border bg-card text-transparent sm:w-auto sm:ps-10 sm:pe-3 sm:text-sm sm:text-foreground [&>option]:text-foreground"
      >
        {LANGUAGES.map((language) => (
          <option key={language.code} value={language.code}>
            {language.native}
          </option>
        ))}
      </select>
    </label>
  );
}

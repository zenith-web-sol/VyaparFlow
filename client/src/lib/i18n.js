import { useLocaleStore, bumpLocale } from '@/store/localeStore';
import { LANGUAGES, LANGUAGE_BY_CODE } from './languages';

// How translation works
// ---------------------
// The English sentence IS the key:  t('Add product')  and  t('Hello, {{name}}', { name }).
// Each language file in src/locales/ maps English sentences to that language. A sentence
// that has no translation is shown in English, so a screen that is not translated yet
// still works. Language files load on demand, only the chosen one is downloaded.
//   npm run i18n:check   lists sentences that still need a translation.

const loaders = {
  hi: () => import('@/locales/hi.js'),
  bn: () => import('@/locales/bn.js'),
  mr: () => import('@/locales/mr.js'),
  gu: () => import('@/locales/gu.js'),
  ta: () => import('@/locales/ta.js'),
  te: () => import('@/locales/te.js'),
  ur: () => import('@/locales/ur.js'),
  es: () => import('@/locales/es.js'),
  fr: () => import('@/locales/fr.js'),
  de: () => import('@/locales/de.js'),
  pt: () => import('@/locales/pt.js'),
  ru: () => import('@/locales/ru.js'),
  zh: () => import('@/locales/zh.js'),
  ja: () => import('@/locales/ja.js'),
  ar: () => import('@/locales/ar.js'),
};

const STORAGE_KEY = 'vf-language';
let messages = {};

export function t(text, vars) {
  const translated = messages[text] ?? text;
  if (!vars) return translated;
  return translated.replace(/\{\{(\w+)\}\}/g, (whole, name) => (name in vars ? String(vars[name]) : whole));
}

// "2" -> "1 item" / "2 items": the plural rule of the current language decides the form.
// forms: { one: 'Delete {{count}} item', other: 'Delete {{count}} items' }. Other languages
// translate each form's sentence the usual way.
export function tPlural(forms, count) {
  const category = new Intl.PluralRules(currentLocale()).select(count);
  return t(forms[category] ?? forms.other, { count });
}

export const currentLanguage = () => useLocaleStore.getState().language;
export const currentLocale = () => (LANGUAGE_BY_CODE[currentLanguage()] ?? LANGUAGE_BY_CODE.en).locale;

// Numbers use Western digits (0-9) in every language: they are what shops and bills use.
export const numberLocale = () => `${currentLocale()}-u-nu-latn`;

const store = {
  read() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  },
  write(code) {
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      /* private mode: the choice just lasts until the tab closes */
    }
  },
};

function guessLanguage() {
  for (const tag of navigator.languages ?? [navigator.language]) {
    const code = String(tag).toLowerCase().split('-')[0];
    if (LANGUAGE_BY_CODE[code]) return code;
  }
  return 'en';
}

async function load(code) {
  if (code === 'en' || !loaders[code]) return {};
  try {
    return (await loaders[code]()).default;
  } catch {
    return {}; // offline or a stale deploy: fall back to English
  }
}

function applyToPage(code) {
  const language = LANGUAGE_BY_CODE[code];
  document.documentElement.lang = language.code;
  document.documentElement.dir = language.dir;
}

export async function setLanguage(code, { remember = true } = {}) {
  const next = LANGUAGE_BY_CODE[code] ? code : 'en';
  messages = await load(next);
  applyToPage(next);
  if (remember) store.write(next);
  bumpLocale({ language: next });
}

// Called once before the app first draws, so the first screen is already in the right language.
export async function initLanguage() {
  const saved = store.read();
  const code = saved && LANGUAGE_BY_CODE[saved] ? saved : guessLanguage();
  messages = await load(code);
  applyToPage(code);
  useLocaleStore.setState({ language: code });
}

export { LANGUAGES };

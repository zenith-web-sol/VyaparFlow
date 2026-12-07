// The languages offered in the app. `locale` is used for numbers and dates.
// `dir` is the writing direction: Arabic and Urdu are written right to left.
export const LANGUAGES = [
  { code: 'en', name: 'English', native: 'English', dir: 'ltr', locale: 'en-IN' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी', dir: 'ltr', locale: 'hi-IN' },
  { code: 'bn', name: 'Bengali', native: 'বাংলা', dir: 'ltr', locale: 'bn-IN' },
  { code: 'mr', name: 'Marathi', native: 'मराठी', dir: 'ltr', locale: 'mr-IN' },
  { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી', dir: 'ltr', locale: 'gu-IN' },
  { code: 'ta', name: 'Tamil', native: 'தமிழ்', dir: 'ltr', locale: 'ta-IN' },
  { code: 'te', name: 'Telugu', native: 'తెలుగు', dir: 'ltr', locale: 'te-IN' },
  { code: 'ur', name: 'Urdu', native: 'اردو', dir: 'rtl', locale: 'ur-IN' },
  { code: 'es', name: 'Spanish', native: 'Español', dir: 'ltr', locale: 'es' },
  { code: 'fr', name: 'French', native: 'Français', dir: 'ltr', locale: 'fr' },
  { code: 'de', name: 'German', native: 'Deutsch', dir: 'ltr', locale: 'de' },
  { code: 'pt', name: 'Portuguese', native: 'Português', dir: 'ltr', locale: 'pt' },
  { code: 'ru', name: 'Russian', native: 'Русский', dir: 'ltr', locale: 'ru' },
  { code: 'zh', name: 'Chinese (Simplified)', native: '简体中文', dir: 'ltr', locale: 'zh-CN' },
  { code: 'ja', name: 'Japanese', native: '日本語', dir: 'ltr', locale: 'ja' },
  { code: 'ar', name: 'Arabic', native: 'العربية', dir: 'rtl', locale: 'ar' },
];

export const LANGUAGE_BY_CODE = Object.fromEntries(LANGUAGES.map((language) => [language.code, language]));

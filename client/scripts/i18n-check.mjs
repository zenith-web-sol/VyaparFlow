// Lists every sentence in the app that is shown through t('...') and says which
// languages still have no translation for it.
//   npm run i18n:check            summary per language
//   npm run i18n:check -- --list  also print each missing sentence
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name !== 'locales') walk(full);
    } else if (/\.(jsx?|mjs)$/.test(name)) files.push(full);
  }
})(root);

const keys = new Set();
const pattern = /\bt\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g;
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  for (const match of text.matchAll(pattern)) keys.add((match[1] ?? match[2]).replace(/\\'/g, "'").replace(/\\"/g, '"'));
}
// Sentences inside tPlural({ one: '...', other: '...' }) and a few shared lists.
const formPattern = /\b(?:one|other):\s*'((?:[^'\\]|\\.)*)'/g;
for (const file of files) for (const m of readFileSync(file, 'utf8').matchAll(formPattern)) keys.add(m[1].replace(/\\'/g, "'"));

// Validation messages inside zod schemas are plain strings; the form fields translate them
// when they show them. Only schema files and the settings form are scanned for them.
for (const file of files.filter((f) => /schemas?\.js$|SettingsPage\.jsx$/.test(f))) {
  for (const m of readFileSync(file, 'utf8').matchAll(/'([A-Z][^'\n]{4,})'/g)) keys.add(m[1]);
}

// Labels kept in lists (navigation, onboarding steps, status words): translated where shown.
for (const file of files.filter((f) => /navigation\.js$|DashboardPage\.jsx$|AuthLayout\.jsx$|OrderStatusBadge\.jsx$|RouteMeta\.jsx$/.test(f))) {
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/(?:label|text|description|title):\s*'((?:[^'\\]|\\.)*)'/g)) keys.add(m[1].replace(/\\'/g, "'"));
  for (const m of text.matchAll(/'\/[a-z-]*':\s*'([^']+)'/g)) keys.add(m[1]);
}
keys.add('Page not found');
const localeDir = join(root, 'locales');
const showList = process.argv.includes('--list');
console.log(`${keys.size} sentences in the app\n`);
for (const name of readdirSync(localeDir).filter((n) => n.endsWith('.js')).sort()) {
  const catalog = (await import(pathToFileURL(join(localeDir, name)).href)).default;
  const missing = [...keys].filter((k) => !(k in catalog));
  const unused = Object.keys(catalog).filter((k) => !keys.has(k));
  console.log(`${name.replace('.js', '').padEnd(4)} ${String(keys.size - missing.length).padStart(4)} translated, ${missing.length} missing, ${unused.length} unused`);
  if (showList) missing.forEach((k) => console.log(`      - ${k}`));
}

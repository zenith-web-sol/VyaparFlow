// Checks a running deployment from the outside.
//
//   npm run smoke -- https://your-api.onrender.com https://your-app.vercel.app
//
// 1. /api/health answers and the database is connected (the first call can take a minute
//    while Render wakes the server).
// 2. The API allows your website's origin (CORS) and rejects a stranger's.
// 3. A protected route says 401 without a login.
const [apiArg, siteArg] = process.argv.slice(2);
if (!apiArg || !siteArg) {
  console.error('Usage: npm run smoke -- <api address> <website address>');
  process.exit(2);
}
const api = apiArg.replace(/\/$/, '');
const site = siteArg.replace(/\/$/, '');
let failed = 0;
const report = (pass, text) => {
  console.log(`  ${pass ? 'ok  ' : 'FAIL'}  ${text}`);
  if (!pass) failed += 1;
};
const call = (path, options) => fetch(`${api}${path}`, { signal: AbortSignal.timeout(90000), ...options });

try {
  const health = await call('/api/health');
  const body = await health.json().catch(() => ({}));
  report(health.ok && body?.data?.database === 'connected', `health: HTTP ${health.status}, database ${body?.data?.database ?? 'unknown'}`);

  const good = await call('/api/health', { method: 'OPTIONS', headers: { Origin: site, 'Access-Control-Request-Method': 'GET' } });
  report(good.headers.get('access-control-allow-origin') === site && good.headers.get('access-control-allow-credentials') === 'true', `CORS allows ${site}`);

  const bad = await call('/api/health', { method: 'OPTIONS', headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'GET' } });
  report(bad.headers.get('access-control-allow-origin') !== 'https://evil.example', 'CORS refuses an unknown website');

  const guarded = await call('/api/billing');
  report(guarded.status === 401, `protected route answers 401 without a login (got ${guarded.status})`);
} catch (error) {
  report(false, `request failed: ${error.message}`);
}
console.log(failed ? `\n${failed} check(s) failed.` : '\nAll checks passed.');
process.exit(failed ? 1 : 0);

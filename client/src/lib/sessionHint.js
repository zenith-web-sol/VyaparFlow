// The refresh token lives in an httpOnly cookie that JavaScript cannot see.
// So the app keeps one harmless boolean ("this browser has logged in before")
// to decide whether it is worth asking the server for a silent refresh on page
// load. It holds NO token or personal data. Without it, every visitor who never
// logged in would trigger a pointless 401 request on every page load.
const KEY = 'vf-has-session';

export function hasSessionHint() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return true; // storage blocked: just try the refresh
  }
}

export function setSessionHint() {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    /* storage unavailable: harmless */
  }
}

export function clearSessionHint() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable: harmless */
  }
}

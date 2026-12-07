// Google sign-in through Firebase Authentication. Firebase is only used to let the
// person pick a Google account and to hand us a signed ID token; our own server
// verifies that token and issues our own session. Firebase's own session is
// signed out straight away, so nothing else relies on it.
//
// The SDK is loaded on demand, so people who never press the Google button do
// not download it.

import { t } from '@/lib/i18n';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const googleEnabled = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);

const FRIENDLY = {
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
  'auth/network-request-failed': 'Could not reach Google. Check your internet connection.',
  'auth/unauthorized-domain': 'This website address is not allowed for Google sign-in yet. Add it under Firebase > Authentication > Settings > Authorized domains.',
  'auth/operation-not-allowed': 'Google sign-in is not turned on in Firebase yet.',
};

// Opens the Google account picker. Resolves to { idToken, email, name }, or to
// null when the person closed the window. Other problems throw an Error with a
// message that is safe to show.
export async function getGoogleIdToken() {
  if (!googleEnabled) throw new Error(t('Google sign-in is not set up on this site.'));

  const [{ initializeApp, getApps }, { getAuth, GoogleAuthProvider, signInWithPopup, signOut }] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
  ]);

  const app = getApps()[0] || initializeApp(config);
  const auth = getAuth(app);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  try {
    const result = await signInWithPopup(auth, provider);
    const idToken = await result.user.getIdToken();
    const profile = { idToken, email: result.user.email, name: result.user.displayName || '' };
    await signOut(auth).catch(() => {});
    return profile;
  } catch (error) {
    if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request') return null;
    throw new Error(t(FRIENDLY[error.code] || 'Google sign-in failed. Please try again.'));
  }
}

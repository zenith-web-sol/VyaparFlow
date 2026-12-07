import { useEffect } from 'react';
import { useAuthStore } from '@/store/authStore';
import { useLaunchStore } from '@/store/launchStore';

// Plays the "cover" version of the launch transition right after someone logs in or
// registers. Restoring an existing session on page load goes loading -> authenticated,
// which is deliberately NOT treated as a login.
export default function LaunchOnLogin() {
  useEffect(
    () =>
      useAuthStore.subscribe((state, previous) => {
        if (previous.status === 'unauthenticated' && state.status === 'authenticated') {
          useLaunchStore.getState().startCover('/app');
        }
      }),
    []
  );
  return null;
}

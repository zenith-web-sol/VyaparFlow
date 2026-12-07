import { useEffect } from 'react';
import { connectSocket, disconnectSocket } from '@/lib/socket';
import { useNotificationStore } from '@/store/notificationStore';

// Mounted once in the app frame: loads notifications and keeps the live connection open.
export function useLiveUpdates() {
  useEffect(() => {
    useNotificationStore.getState().load();
    connectSocket();
    return () => {
      disconnectSocket();
      useNotificationStore.getState().reset();
    };
  }, []);
}

import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import FullScreenLoader from '@/components/common/FullScreenLoader';

// Wrap pages only for logged-out visitors (login, register). A logged-in user
// is sent to the page they originally wanted, or to the app home.
export default function GuestRoute() {
  const status = useAuthStore((state) => state.status);
  const location = useLocation();

  if (status === 'idle' || status === 'loading') return <FullScreenLoader />;
  if (status === 'authenticated') {
    const from = location.state?.from;
    return <Navigate to={from ? `${from.pathname}${from.search || ''}` : '/app'} replace />;
  }
  return <Outlet />;
}

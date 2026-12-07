import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import FullScreenLoader from '@/components/common/FullScreenLoader';

// Wrap pages that need a login:
//   <Route element={<ProtectedRoute />}> <Route path="/app" ... /> </Route>
// This is only a convenience for users. Real protection is the server's
// protect/authorize middleware, because anyone can edit frontend code.
export default function ProtectedRoute() {
  const status = useAuthStore((state) => state.status);
  const location = useLocation();

  if (status === 'idle' || status === 'loading') return <FullScreenLoader />;
  if (status !== 'authenticated') {
    // Remember where they were going so login can send them back.
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return <Outlet />;
}

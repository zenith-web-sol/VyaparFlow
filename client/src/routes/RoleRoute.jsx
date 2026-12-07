import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';

// Wrap pages only some roles may open (use inside ProtectedRoute):
//   <Route element={<RoleRoute roles={[ROLES.OWNER]} />}> ... </Route>
// Like ProtectedRoute this is a courtesy to the user. The server's authorize()
// middleware is what actually protects the data.
export default function RoleRoute({ roles }) {
  const role = useAuthStore((state) => state.user?.role);
  if (!roles.includes(role)) return <Navigate to="/app" replace />;
  return <Outlet />;
}

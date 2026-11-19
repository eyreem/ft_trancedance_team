import { Navigate, useLocation } from 'react-router';
import AdminRoutes from './pages/admin/AdminRoutes';

export default function App() {
  const { pathname } = useLocation();

  if (pathname === '/') {
    return <Navigate to="/admin/reservations" replace />;
  }

  return <AdminRoutes />;
}

import { useContext } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { SessionContext } from '../../auth/Session';
import { useLanguage } from '../../language/useLanguage';
import { managementHome } from '../../auth/permissions';
import AdminLayout from './AdminLayout';
import './admin.css';
import ApiAccess from './apiAccess/ApiAccess';
import Dashboard from './dashboard/Dashboard';
import ImportExport from './importExport/ImportExport';
import Reservations from './reservations/Reservations';
import DisableRoom from './rooms/DisableRoom';
import RoomForm from './rooms/RoomForm';
import Rooms from './rooms/Rooms';
import UserActivity from './users/UserActivity';
import UserForm from './users/UserForm';
import Users from './users/Users';

export default function AdminRoutes() {
  const { language, setLanguage } = useLanguage();
  const home = managementHome(useContext(SessionContext)!.user!.role);
  return (
    <AdminLayout language={language} onLanguageChange={setLanguage}>
      <Routes>
        <Route>
          <Route index element={<Navigate to={home} replace />} />
          <Route path="dashboard" element={<Dashboard language={language} />} />
          <Route path="users" element={<Users language={language} />} />
          <Route path="users/new" element={<UserForm language={language} />} />
          <Route path="users/:userId/edit" element={<UserForm language={language} />} />
          <Route path="users/:userId/activity" element={<UserActivity language={language} />} />
          <Route path="rooms" element={<Rooms language={language} />} />
          <Route path="rooms/new" element={<RoomForm language={language} />} />
          <Route path="rooms/:roomId/edit" element={<RoomForm language={language} />} />
          <Route path="rooms/:roomId/disable" element={<DisableRoom language={language} />} />
          <Route path="reservations" element={<Reservations language={language} />} />
          <Route path="importExport" element={<ImportExport language={language} />} />
          <Route path="apiAccess" element={<ApiAccess language={language} />} />
          <Route path="*" element={<Navigate to={home} replace />} />
        </Route>
      </Routes>
    </AdminLayout>
  );
}

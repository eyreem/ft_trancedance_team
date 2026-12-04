import { Navigate, Route, Routes } from 'react-router';
import AdminShell from './AdminShell';
import { useLanguage } from '../../i18n/useLanguage';
import Dashboard from './Dashboard';
import ApiAccess from './ApiAccess';
import DisableRoom from './DisableRoom';
import ImportExport from './ImportExport';
import Reservations from './Reservations';
import RoomFiles from './RoomFiles';
import RoomForm from './RoomForm';
import Rooms from './Rooms';
import UserActivity from './UserActivity';
import UserForm from './UserForm';
import Users from './Users';
import './admin.css';

export default function AdminRoutes() {
  const { language, setLanguage } = useLanguage();
  return (
    <AdminShell language={language} onLanguageChange={setLanguage}>
      <Routes>
        <Route path="/admin">
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard language={language} />} />
          <Route path="applications" element={<Navigate to="/admin/users?status=pending" replace />} />
          <Route path="users" element={<Users language={language} />} />
          <Route path="users/new" element={<UserForm language={language} />} />
          <Route path="users/:userId/edit" element={<UserForm language={language} />} />
          <Route path="users/:userId/activity" element={<UserActivity language={language} />} />
          <Route path="rooms" element={<Rooms language={language} />} />
          <Route path="rooms/new" element={<RoomForm language={language} />} />
          <Route path="rooms/:roomId/edit" element={<RoomForm language={language} />} />
          <Route path="rooms/:roomId/files" element={<RoomFiles language={language} />} />
          <Route path="rooms/:roomId/disable" element={<DisableRoom language={language} />} />
          <Route path="reservations" element={<Reservations language={language} />} />
          <Route path="importExport" element={<ImportExport language={language} />} />
          <Route path="apiAccess" element={<ApiAccess language={language} />} />
          <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
        </Route>
      </Routes>
    </AdminShell>
  );
}

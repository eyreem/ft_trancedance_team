import { Navigate, Route, Routes } from 'react-router';
import AdminShell from './AdminShell';
import { useLanguage } from '../../i18n/useLanguage';
import Analytics from './Analytics';
import ApiAccess from './ApiAccess';
import Applications from './Applications';
import DisableRoom from './DisableRoom';
import ImportExport from './ImportExport';
import Notifications from './Notifications';
import Overview from './Overview';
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
          <Route index element={<Navigate to="overview" replace />} />
          <Route path="overview" element={<Overview language={language} />} />
          <Route path="applications" element={<Applications language={language} />} />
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
          <Route path="analytics" element={<Analytics language={language} />} />
          <Route path="importExport" element={<ImportExport language={language} />} />
          <Route path="apiAccess" element={<ApiAccess language={language} />} />
          <Route path="notifications" element={<Notifications language={language} />} />
          <Route path="*" element={<Navigate to="/admin/overview" replace />} />
        </Route>
      </Routes>
    </AdminShell>
  );
}

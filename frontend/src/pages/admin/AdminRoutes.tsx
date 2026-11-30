import { Navigate, Route, Routes } from 'react-router';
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

export default function AdminRoutes() {
  return (
    <Routes>
      <Route path="/admin">
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<Overview />} />
        <Route path="applications" element={<Applications />} />
        <Route path="users" element={<Users />} />
        <Route path="users/new" element={<UserForm />} />
        <Route path="users/:userId/edit" element={<UserForm />} />
        <Route path="users/:userId/activity" element={<UserActivity />} />
        <Route path="rooms" element={<Rooms />} />
        <Route path="rooms/new" element={<RoomForm />} />
        <Route path="rooms/:roomId/edit" element={<RoomForm />} />
        <Route path="rooms/:roomId/files" element={<RoomFiles />} />
        <Route path="rooms/:roomId/disable" element={<DisableRoom />} />
        <Route path="reservations" element={<Reservations />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="importExport" element={<ImportExport />} />
        <Route path="apiAccess" element={<ApiAccess />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="*" element={<Navigate to="/admin/overview" replace />} />
      </Route>
    </Routes>
  );
}

import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router';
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
import { previewRooms, previewUsers } from './adminData';

export default function AdminRoutes() {
  // API M3: GET /auth/me -> require ADMIN and APPROVED before showing admin routes.
  // Session API requests must send the cookie with credentials: 'include'.
  const navigate = useNavigate();

  return (
    <Routes>
      <Route path="/admin">
        <Route index element={<Navigate to="overview" replace />} />
        <Route
          path="overview"
          element={<Overview onReviewRequests={() => navigate('/admin/applications')} />}
        />
        <Route path="applications" element={<Applications />} />
        <Route
          path="users"
          element={
            <Users
              onCreate={() => navigate('/admin/users/new')}
              onEdit={(user) => navigate(`/admin/users/${user.id}/edit`)}
              onActivity={(user) => navigate(`/admin/users/${user.id}/activity`)}
            />
          }
        />
        <Route path="users/new" element={<UserForm onBack={() => navigate('/admin/users')} />} />
        <Route path="users/:userId/edit" element={<UserPage />} />
        <Route path="users/:userId/activity" element={<UserPage activity />} />
        <Route
          path="rooms"
          element={
            <Rooms
              onCreate={() => navigate('/admin/rooms/new')}
              onEdit={(room) => navigate(`/admin/rooms/${room.id}/edit`)}
              onFiles={(room) => navigate(`/admin/rooms/${room.id}/files`)}
              onAvailability={(room) => navigate(`/admin/rooms/${room.id}/disable`)}
              onImport={() => navigate('/admin/importExport')}
            />
          }
        />
        <Route path="rooms/new" element={<RoomForm onBack={() => navigate('/admin/rooms')} />} />
        <Route path="rooms/:roomId/edit" element={<RoomPage view="edit" />} />
        <Route path="rooms/:roomId/files" element={<RoomPage view="files" />} />
        <Route path="rooms/:roomId/disable" element={<RoomPage view="disable" />} />
        <Route path="reservations" element={<Reservations />} />
        <Route path="analytics" element={<Analytics />} />
        <Route
          path="importExport"
          element={<ImportExport onViewRooms={() => navigate('/admin/rooms')} />}
        />
        <Route path="apiAccess" element={<ApiAccess />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="*" element={<Navigate to="/admin/overview" replace />} />
      </Route>
    </Routes>
  );
}

function UserPage({ activity = false }: { activity?: boolean }) {
  const { userId } = useParams();
  const navigate = useNavigate();
  // API M3: GET /admin/users -> response.users; select the route userId. No GET-by-ID yet.
  const user = previewUsers.find((item) => item.id === userId);

  if (!user) {
    return <Navigate to="/admin/users" replace />;
  }

  if (activity) {
    return (
      <UserActivity key={user.id} user={user} preview onBack={() => navigate('/admin/users')} />
    );
  }

  return (
    <UserForm
      key={user.id}
      user={user}
      preview
      onBack={() => navigate('/admin/users')}
      onActivity={() => navigate(`/admin/users/${user.id}/activity`)}
    />
  );
}

function RoomPage({ view }: { view: 'edit' | 'files' | 'disable' }) {
  const { roomId } = useParams();
  const navigate = useNavigate();
  // API M4: GET /rooms/:id using roomId from the route; replace the preview lookup.
  const room = previewRooms.find((item) => item.id === roomId);
  const onBack = () => navigate('/admin/rooms');

  if (!room) {
    return <Navigate to="/admin/rooms" replace />;
  }

  if (view === 'files') {
    return <RoomFiles key={room.id} room={room} preview onBack={onBack} />;
  }

  if (view === 'disable') {
    return <DisableRoom key={room.id} room={room} preview onBack={onBack} />;
  }

  return (
    <RoomForm
      key={room.id}
      room={room}
      preview
      onBack={onBack}
      onFiles={() => navigate(`/admin/rooms/${room.id}/files`)}
      onAvailability={() => navigate(`/admin/rooms/${room.id}/disable`)}
    />
  );
}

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
import { useAdminData, toAdminUser, type ApiUser } from './adminApi';
import type { AdminRoom } from './adminData';
import AdminLayout, { type AdminSection } from './AdminLayout';
import { useLanguage } from '../../i18n/useLanguage';
import { adminLayoutText } from '../../i18n/admin/adminLayout';

export default function AdminRoutes() {
  const navigate = useNavigate();
  const session = useAdminData<ApiUser>('auth/me');
  if (['401', 'UNAUTHENTICATED'].includes(session.error))
    return <Navigate to="/#auth/login" replace />;
  if (!session.loading && session.data?.role === 'STUDENT')
    return <Navigate to="/#rooms" replace />;
  if (session.loading || session.error || session.data?.status !== 'APPROVED') {
    return (
      <AdminRequestStatus
        loading={session.loading}
        error={session.error || '403'}
        onRetry={session.reload}
      />
    );
  }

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
        <Route path="users/:userId/edit" element={<UserPage currentUserId={session.data.id} />} />
        <Route
          path="users/:userId/activity"
          element={<UserPage activity currentUserId={session.data.id} />}
        />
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

function UserPage({
  activity = false,
  currentUserId,
}: {
  activity?: boolean;
  currentUserId: string;
}) {
  const { userId } = useParams();
  const navigate = useNavigate();
  const api = useAdminData<{ users: ApiUser[] }>('admin/users');
  const record = api.data?.users.find((item) => item.id === userId);
  if (api.loading || api.error || !record) {
    return (
      <AdminRequestStatus
        activePage="users"
        loading={api.loading}
        error={api.error || '404'}
        onRetry={api.reload}
      />
    );
  }
  const user = toAdminUser(record);

  if (activity) {
    return <UserActivity key={user.id} user={user} onBack={() => navigate('/admin/users')} />;
  }

  return (
    <UserForm
      key={user.id}
      user={user}
      currentUserId={currentUserId}
      onBack={() => navigate('/admin/users')}
      onActivity={() => navigate(`/admin/users/${user.id}/activity`)}
    />
  );
}

function RoomPage({ view }: { view: 'edit' | 'files' | 'disable' }) {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const api = useAdminData<AdminRoom>(`rooms/${roomId}`);
  const room = api.data;
  const onBack = () => navigate('/admin/rooms');

  if (api.loading || api.error || !room) {
    return (
      <AdminRequestStatus
        activePage="rooms"
        loading={api.loading}
        error={api.error || '404'}
        onRetry={api.reload}
      />
    );
  }

  if (view === 'files') return <RoomFiles key={room.id} room={room} onBack={onBack} />;

  if (view === 'disable') return <DisableRoom key={room.id} room={room} onBack={onBack} />;

  return (
    <RoomForm
      key={room.id}
      room={room}
      onBack={onBack}
      onFiles={() => navigate(`/admin/rooms/${room.id}/files`)}
      onAvailability={() => navigate(`/admin/rooms/${room.id}/disable`)}
    />
  );
}

function AdminRequestStatus({
  activePage = 'overview',
  loading,
  error,
  onRetry,
}: {
  activePage?: AdminSection;
  loading: boolean;
  error: string;
  onRetry: () => void;
}) {
  const { language, setLanguage } = useLanguage();
  const text = adminLayoutText[language];
  const title =
    activePage === 'users' ? text.people : activePage === 'rooms' ? text.navRooms : text.overview;
  return (
    <AdminLayout
      activePage={activePage}
      title={title}
      language={language}
      onLanguageChange={setLanguage}
      loading={loading}
      error={loading ? undefined : error}
      onRetry={onRetry}
    >
      {null}
    </AdminLayout>
  );
}

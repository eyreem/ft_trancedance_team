import { Route, Routes } from 'react-router';
import { SessionContext, useSession } from './Session';
import AdminRoutes from './pages/admin/AdminRoutes';
import RequireManagement from './pages/admin/RequireManagement';
import AccountStatus from './pages/auth/AccountStatus';
import AccountStatusRoute from './pages/auth/AccountStatusRoute';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import Home from './pages/public/Home';
import LegalPage from './pages/public/LegalPage';
import RequireStudent from './pages/student/RequireStudent';
import StudentWorkspace from './pages/student/StudentWorkspace';

export default function App() {
  const session = useSession();

  return (
    <SessionContext.Provider value={session}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/home" element={<Home />} />
        <Route path="/privacy" element={<LegalPage kind="privacy" />} />
        <Route path="/terms" element={<LegalPage kind="terms" />} />
        <Route path="/auth/login" element={<Login />} />
        <Route path="/auth/register" element={<Register />} />
        <Route path="/account/pending" element={<AccountStatusRoute kind="pending" />} />
        <Route path="/account/rejected" element={<AccountStatusRoute kind="rejected" />} />
        <Route path="/account/suspended" element={<AccountStatusRoute kind="suspended" />} />

        <Route element={<RequireStudent />}>
          <Route path="/rooms/:roomId?" element={<StudentWorkspace page="rooms" />} />
          <Route path="/bookings" element={<StudentWorkspace page="bookings" />} />
          <Route path="/notifications" element={<StudentWorkspace page="notifications" />} />
          <Route path="/activity" element={<StudentWorkspace page="activity" />} />
          <Route path="/booking/review" element={<StudentWorkspace page="review" />} />
          <Route path="/booking/success/:bookingId?" element={<StudentWorkspace page="success" />} />
        </Route>

        <Route path="/admin/*" element={<RequireManagement><AdminRoutes /></RequireManagement>} />
        <Route path="*" element={<AccountStatus kind="notFound" />} />
      </Routes>
    </SessionContext.Provider>
  );
}

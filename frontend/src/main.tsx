import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import './theme/theme.css';
import './styles/global.css';
import './styles/components.css';
import './pages/student/student.css';
import './pages/student/booking.css';
import './pages/student/engagement.css';
import './pages/auth/auth.css';
import './pages/public/public.css';
import './pages/public/motion.css';
import App from './App';
import { applyTheme, savedTheme } from './theme/theme';

applyTheme(savedTheme());

const root = document.getElementById('root');

createRoot(root!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);

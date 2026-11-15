import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'bootstrap/dist/css/bootstrap.min.css';
import './index.css';
import './components/shared.css';
import './pages/student/student.css';
import './pages/student/booking.css';
import './pages/student/engagement.css';
import './pages/auth/auth.css';
import './pages/public/public.css';
import App from './App';

const root = document.getElementById('root');
if (!root) {
  throw new Error('Missing root element');
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

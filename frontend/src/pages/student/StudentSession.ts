import { createContext } from 'react';
import type { ApiUser } from '../../api/auth';

export const StudentSession = createContext<{
  user: ApiUser;
  signOut: () => Promise<void>;
  refresh: () => void;
} | null>(null);

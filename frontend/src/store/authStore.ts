import { create } from 'zustand';
import type { User, UserRole } from '../types';
import api from '../api/client';

/** Where each role lands after signing in. */
export const homePath = (role: UserRole) => (role === 'Admin' ? '/admin/users' : '/projects');

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (token: string, refresh: string, user: User) => void;
  updateUser: (user: User) => void;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
}

const readUser = (): User | null => {
  try {
    const raw = localStorage.getItem('sop_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const clear = () => {
  localStorage.removeItem('sop_access_token');
  localStorage.removeItem('sop_refresh_token');
  localStorage.removeItem('sop_user');
};

export const useAuthStore = create<AuthState>((set) => ({
  user: readUser(),
  isAuthenticated: !!localStorage.getItem('sop_access_token'),
  isLoading: false,

  login: (token, refresh, user) => {
    localStorage.setItem('sop_access_token', token);
    localStorage.setItem('sop_refresh_token', refresh);
    localStorage.setItem('sop_user', JSON.stringify(user));
    set({ user, isAuthenticated: true });
  },

  updateUser: (user) => {
    localStorage.setItem('sop_user', JSON.stringify(user));
    set({ user });
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      /* the token may already be dead - still sign out here */
    } finally {
      clear();
      set({ user: null, isAuthenticated: false });
    }
  },

  checkAuth: async () => {
    if (!localStorage.getItem('sop_access_token')) {
      set({ user: null, isAuthenticated: false });
      return;
    }
    try {
      set({ isLoading: true });
      const res = await api.get('/auth/me');
      localStorage.setItem('sop_user', JSON.stringify(res.data.user));
      set({ user: res.data.user, isAuthenticated: true, isLoading: false });
    } catch {
      clear();
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },
}));

// When the server reports a different role than the one we hold, switch to it.
window.addEventListener('sop-role', (event) => {
  const role = (event as CustomEvent).detail as UserRole;
  const { user } = useAuthStore.getState();
  if (user && user.role !== role) {
    const updated = { ...user, role };
    localStorage.setItem('sop_user', JSON.stringify(updated));
    useAuthStore.setState({ user: updated });
  }
});

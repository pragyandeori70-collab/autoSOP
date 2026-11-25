import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

const clearSession = () => {
  localStorage.removeItem('sop_access_token');
  localStorage.removeItem('sop_refresh_token');
  localStorage.removeItem('sop_user');
};

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('sop_access_token');
  if (token && config.headers) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => {
    // The server sends the caller's current role with every reply, so a role
    // change made by an administrator shows up on the very next request.
    const role = response.headers['x-user-role'];
    if (role) window.dispatchEvent(new CustomEvent('sop-role', { detail: role }));
    return response;
  },
  async (error) => {
    const original = error.config;
    const isLogin = original?.url?.includes('/auth/login');
    if (error.response?.status === 401 && !isLogin && !original._retry) {
      original._retry = true;
      const refresh = localStorage.getItem('sop_refresh_token');
      if (refresh) {
        try {
          const res = await axios.post('/api/auth/refresh', {}, { headers: { Authorization: `Bearer ${refresh}` } });
          localStorage.setItem('sop_access_token', res.data.access_token);
          original.headers.Authorization = `Bearer ${res.data.access_token}`;
          return api(original);
        } catch {
          /* fall through to sign-out */
        }
      }
      clearSession();
      window.location.href = '/login?ended=1';
    }
    return Promise.reject(error);
  },
);

export default api;

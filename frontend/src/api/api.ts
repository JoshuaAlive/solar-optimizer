import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT automatically
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Redirect to login on 401
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  },
);

// --- Auth ---
export const auth = {
  register: (data: { fullName: string; email: string; password: string }) =>
    api.post('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
};

// --- Users ---
export const userProfile = {
  get: () => api.get('/users/profile'),
  updateTariff: (tariff: number) => api.put('/users/tariff', { electricityTariffNaira: tariff }),
};

// --- Solar Config ---
export const solarConfig = {
  get: () => api.get('/solar-config'),
  upsert: (data: {
    panelWattage: number;
    batteryCapacityKwh: number;
    latitude: number;
    longitude: number;
    city: string;
  }) => api.put('/solar-config', data),
};

// --- Appliances ---
export const appliances = {
  list: () => api.get('/appliances'),
  create: (data: {
    name: string;
    powerRatingWatts: number;
    priorityLevel: string;
    isDeferrable: boolean;
  }) => api.post('/appliances', data),
  remove: (id: number) => api.delete(`/appliances/${id}`),
};

// --- Pipeline ---
export const pipeline = {
  run: () => api.post('/pipeline/run'),
};

// --- Forecasts ---
export const forecasts = {
  list: () => api.get('/forecasts'),
  detail: (id: number) => api.get(`/forecasts/${id}`),
  overrideSchedule: (scheduleId: number, powerSource: string) =>
    api.patch(`/forecasts/schedule/${scheduleId}`, { powerSource }),
};

// --- Notifications ---
export const notifications = {
  list: () => api.get('/notifications'),
  markRead: (id: number) => api.patch(`/notifications/${id}/read`),
};

export default api;

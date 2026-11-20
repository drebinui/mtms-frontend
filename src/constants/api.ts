export const API_BASE_URL = '/api/v1';
export const API_TIMEOUT_MS = 20_000;
export const authEndpoints = {
  login: '/auth/login',
  signup: '/auth/signup',
  refresh: '/auth/refresh',
  logout: '/auth/logout',
  me: '/users/me',
} as const;
export const catalogEndpoints = { locations: '/locations', carriers: '/carriers' } as const;
export const shipmentEndpoints = {
  list: '/shipments',
  detail: (id: string) => `/shipments/${encodeURIComponent(id)}`,
  events: (id: string) => `/shipments/${encodeURIComponent(id)}/events`,
} as const;
export const legEndpoints = {
  list: (shipmentId: string) => `/shipments/${encodeURIComponent(shipmentId)}/legs`,
  detail: (id: string) => `/legs/${encodeURIComponent(id)}`,
  events: (id: string) => `/legs/${encodeURIComponent(id)}/events`,
} as const;

export const usersEndpoint = '/users';

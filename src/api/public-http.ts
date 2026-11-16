import axios from 'axios';
import { normalizeApiError } from './errors';

export function createPublicHttp() {
  const http = axios.create({
    baseURL: '/api/v1',
    withCredentials: true,
    timeout: 20000,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  });
  http.interceptors.response.use(
    (response) => response,
    (error: unknown) => Promise.reject(normalizeApiError(error)),
  );
  return http;
}

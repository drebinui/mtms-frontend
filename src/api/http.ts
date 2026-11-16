import axios, { type InternalAxiosRequestConfig } from 'axios';
import { ApiError, normalizeApiError } from './errors';

export interface SessionTransport {
  getAccessToken(): Promise<string>;
  getGeneration(): string | number;
  refreshAfter401(rejectedToken?: string): Promise<string>;
  reconcile?(): Promise<void>;
  assertCurrent?(): Promise<void>;
}
interface PrivateConfig extends InternalAxiosRequestConfig {
  sessionGeneration?: string | number;
  accessTokenUsed?: string;
  authRetried?: boolean;
}

export function createHttpClient(session: SessionTransport) {
  const http = axios.create({
    baseURL: '/api/v1',
    withCredentials: true,
    timeout: 20000,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  });
  http.interceptors.request.use(async (config: PrivateConfig) => {
    const generation = session.getGeneration();
    const token = await session.getAccessToken();
    if (generation !== session.getGeneration()) throw new ApiError('SESSION_CHANGED');
    config.sessionGeneration = generation;
    config.accessTokenUsed = token;
    config.headers.set('Authorization', `Bearer ${token}`);
    return config;
  });
  http.interceptors.response.use(
    async (response) => {
      await session.assertCurrent?.();
      const config = response.config as PrivateConfig;
      if (config.sessionGeneration !== session.getGeneration())
        throw new ApiError('SESSION_CHANGED');
      return response;
    },
    async (error: unknown) => {
      await session.assertCurrent?.();
      const config: PrivateConfig | undefined = axios.isAxiosError(error)
        ? error.config
        : undefined;
      if (config && config.sessionGeneration !== session.getGeneration())
        throw new ApiError('SESSION_CHANGED');
      const normalized = normalizeApiError(error);
      if (normalized.status === 403) await session.reconcile?.();
      if (normalized.status !== 401 || !config || config.authRetried || config.signal?.aborted)
        throw normalized;
      config.authRetried = true;
      await session.refreshAfter401(config.accessTokenUsed);
      if (config.sessionGeneration !== session.getGeneration())
        throw new ApiError('SESSION_CHANGED');
      return http.request(config);
    },
  );
  return http;
}

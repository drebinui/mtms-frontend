import axios from 'axios';
import type { ValidationDetail } from '../interfaces/api';

export class ApiError extends Error {
  readonly code: string;
  readonly status: number | null;
  readonly requestId?: string;
  readonly retryAfterSeconds?: number;
  readonly details?: ValidationDetail[];

  constructor(
    code: string,
    status: number | null = null,
    options: {
      requestId?: string;
      retryAfterSeconds?: number;
      details?: ValidationDetail[];
    } = {},
  ) {
    super(code);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    Object.assign(this, options);
  }
}

export function normalizeApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (!axios.isAxiosError(error)) return new ApiError('UNEXPECTED_ERROR');
  if (axios.isCancel(error)) return new ApiError('REQUEST_CANCELLED');
  const status = error.response?.status ?? null;
  const payload: unknown = error.response?.data;
  const server =
    payload && typeof payload === 'object' && 'error' in payload ? payload.error : null;
  const record = server && typeof server === 'object' ? (server as Record<string, unknown>) : {};
  const rawRetry = error.response?.headers['retry-after'];
  const retry =
    typeof rawRetry === 'string' && /^\d+$/.test(rawRetry) ? Number(rawRetry) : undefined;
  const details = Array.isArray(record.details)
    ? record.details.filter(
        (item): item is ValidationDetail =>
          !!item &&
          typeof item === 'object' &&
          Array.isArray(item.path) &&
          item.path.every(
            (part: unknown) => typeof part === 'string' || typeof part === 'number',
          ) &&
          typeof item.code === 'string',
      )
    : undefined;
  return new ApiError(
    typeof record.code === 'string' ? record.code : status ? 'HTTP_ERROR' : 'NETWORK_ERROR',
    status,
    {
      requestId:
        typeof record.requestId === 'string' && /^[a-f0-9-]{36}$/i.test(record.requestId)
          ? record.requestId
          : undefined,
      retryAfterSeconds: retry !== undefined && Number.isSafeInteger(retry) ? retry : undefined,
      details,
    },
  );
}

import type { components, paths } from './generated/schema';

export type User = components['schemas']['User'];
export type UserRole = User['role'];
export type LoginInput = paths['/auth/login']['post']['requestBody']['content']['application/json'];
export type SignupInput = components['schemas']['SignupInput'];
export type SessionData =
  paths['/auth/login']['post']['responses'][200]['content']['application/json']['data'];
export type SignupData = components['schemas']['SignupResponse']['data'];
export type ValidationDetail = { path: (string | number)[]; code: string };

export interface ApiErrorInfo {
  code: string;
  status: number | null;
  requestId?: string;
  retryAfterSeconds?: number;
  details?: ValidationDetail[];
}

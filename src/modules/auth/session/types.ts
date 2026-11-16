import type { ApiError } from '../../../api/errors';
import type { LoginInput, SessionData, SignupInput, User } from '../../../api/types';

export interface AuthApi {
  login(input: LoginInput): Promise<SessionData>;
  signup(input: SignupInput): Promise<SessionData>;
  refresh(): Promise<SessionData>;
  logout(): Promise<void>;
  me(accessToken: string, signal?: AbortSignal): Promise<User>;
}
export type SessionStatus =
  | 'bootstrapping'
  | 'anonymous'
  | 'authenticating'
  | 'authenticated'
  | 'refreshing'
  | 'unavailable'
  | 'loggingOut'
  | 'signedOutPendingRevocation';
export interface SessionSnapshot {
  status: SessionStatus;
  user: User | null;
  error: ApiError | null;
}

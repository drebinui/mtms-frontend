import type { ApiErrorInfo } from './api';
import type { LoginInput, SessionData, SignupInput, User } from './api';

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
  error: ApiErrorInfo | null;
}
// Coordination metadata is deliberately credential-free.
export interface Metadata {
  epoch: number;
  blocked: boolean;
  inFlight?: string;
}
export interface Coordinator {
  run<T>(callback: () => Promise<T>): Promise<T>;
  read(): Metadata;
  readLatest?(): Promise<Metadata>;
  write(value: Metadata): void | Promise<void>;
  subscribe(callback: () => void): () => void;
  dispose?(): void;
}
export interface MetadataStore {
  read(): Promise<Metadata | undefined>;
  write(value: Metadata): Promise<void>;
  close?(): void;
}

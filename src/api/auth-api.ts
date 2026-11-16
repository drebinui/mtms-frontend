import type { AxiosInstance } from 'axios';
import type { LoginInput, SessionData, SignupData, SignupInput, User } from './types';

export function createAuthApi(http: AxiosInstance) {
  return {
    async login(input: LoginInput): Promise<SessionData> {
      return (await http.post<{ data: SessionData }>('/auth/login', input)).data.data;
    },
    async signup(input: SignupInput): Promise<SignupData> {
      return (await http.post<{ data: SignupData }>('/auth/signup', input)).data.data;
    },
    async refresh(): Promise<SessionData> {
      return (await http.post<{ data: SessionData }>('/auth/refresh', {})).data.data;
    },
    async logout(): Promise<void> {
      await http.post('/auth/logout', {});
    },
    async me(accessToken: string, signal?: AbortSignal): Promise<User> {
      return (
        await http.get<{ data: { user: User } }>('/users/me', {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal,
        })
      ).data.data.user;
    },
  };
}

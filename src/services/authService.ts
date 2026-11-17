import { authEndpoints } from '../constants/api';
import type { AxiosInstance } from 'axios';
import type { LoginInput, SessionData, SignupData, SignupInput, User } from '../interfaces/api';

export function createAuthApi(http: AxiosInstance) {
  return {
    async login(input: LoginInput): Promise<SessionData> {
      return (await http.post<{ data: SessionData }>(authEndpoints.login, input)).data.data;
    },
    async signup(input: SignupInput): Promise<SignupData> {
      return (await http.post<{ data: SignupData }>(authEndpoints.signup, input)).data.data;
    },
    async refresh(): Promise<SessionData> {
      return (await http.post<{ data: SessionData }>(authEndpoints.refresh, {})).data.data;
    },
    async logout(): Promise<void> {
      await http.post(authEndpoints.logout, {});
    },
    async me(accessToken: string, signal?: AbortSignal): Promise<User> {
      return (
        await http.get<{ data: { user: User } }>(authEndpoints.me, {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal,
        })
      ).data.data.user;
    },
  };
}

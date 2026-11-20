import type { AxiosInstance } from 'axios';
import { usersEndpoint } from '../constants/api';
import type { ManagedUser, UserList } from '../interfaces/api';
import type { UsersService } from '../interfaces/users';
export function createUsersService(http: AxiosInstance): UsersService {
  return {
    async list(params, signal) {
      return (await http.get<{ data: UserList }>(usersEndpoint, { params, signal })).data.data;
    },
    async create(input) {
      return (await http.post<{ data: { user: ManagedUser } }>(usersEndpoint, input)).data.data
        .user;
    },
  };
}

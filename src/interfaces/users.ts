import type { CreateUser, ManagedUser, UserFilters, UserList } from './api';
export interface UsersService {
  list(filters: UserFilters, signal?: AbortSignal): Promise<UserList>;
  create(input: CreateUser): Promise<ManagedUser>;
}

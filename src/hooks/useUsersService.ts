import { useContext } from 'react';
import { UsersContext } from '../app/usersContext';
export function useUsersService() {
  const service = useContext(UsersContext);
  if (!service) throw new Error('Users service provider is required.');
  return service;
}

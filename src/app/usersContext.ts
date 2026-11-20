import { createContext } from 'react';
import type { UsersService } from '../interfaces/users';
export const UsersContext = createContext<UsersService | null>(null);

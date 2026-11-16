import { createContext } from 'react';
import type { SessionManager } from './manager';
export const SessionContext = createContext<SessionManager | null>(null);
